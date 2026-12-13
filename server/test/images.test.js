import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, fixture } from './helpers/client.js';
import { runScript } from './helpers/process.js';

// What is stored of an uploaded image is the server's own doing, whatever was sent.
let app, client, user;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  user = await client.register('photographer');
});
afterAll(() => app.close());

const picture = (width, height, options = {}) =>
  sharp({ create: { width, height, channels: 3, background: '#3a7', ...options } });
const upload = (image, type) =>
  client.api(user.cookie, 'POST', `/spaces/${user.spaceId}/photos`, client.photoForm(image, {}, type));
const pathOf = (id, size = '') => path.join(app.config.uploads.dir, `${id}${size}.jpg`);
const stored = (id) => Promise.all([fs.readFile(pathOf(id)), fs.readFile(pathOf(id, '.thumb'))]);
const files = async () => (await fs.readdir(app.config.uploads.dir).catch(() => [])).sort();

async function expectClean(id) {
  for (const bytes of await stored(id)) {
    const details = await sharp(bytes).metadata();
    expect(details).toMatchObject({ format: 'jpeg' });
    for (const hidden of ['exif', 'xmp', 'iptc', 'icc']) expect(details[hidden], hidden).toBeUndefined();
    expect(bytes.includes('Exif')).toBe(false);
  }
}

describe('a stored photo', () => {
  test("doesn't say where it was taken", async () => {
    const original = await fixture('with-gps.jpg');
    expect(original.includes('Exif')).toBe(true);
    const { status, data } = await upload(original);
    expect(status).toBe(201);
    await expectClean(data.id);
  });

  test('is at most 1920px, with a preview of 480px, and a small one is not enlarged', async () => {
    const { data } = await upload(await picture(4000, 3000).jpeg().toBuffer());
    expect(data).toMatchObject({ width: 1920, height: 1440 });
    const sizes = await Promise.all((await stored(data.id)).map((bytes) => sharp(bytes).metadata()));
    expect(sizes.map((s) => [s.width, s.height])).toEqual([
      [1920, 1440],
      [480, 360],
    ]);

    expect((await upload(await picture(100, 50).jpeg().toBuffer())).data).toMatchObject({ width: 100, height: 50 });
  });

  test('stands upright, however the phone was held', async () => {
    const { data } = await upload(await picture(80, 40).jpeg().withMetadata({ orientation: 6 }).toBuffer());
    expect(data).toMatchObject({ width: 40, height: 80 });
    await expectClean(data.id);
  });

  test('is a JPEG also when a PNG or a WebP was sent, and what was transparent is white', async () => {
    const clear = { channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } };
    for (const type of ['png', 'webp']) {
      const { status, data } = await upload(await picture(60, 60, clear).toFormat(type).toBuffer(), `image/${type}`);
      expect(status).toBe(201);
      await expectClean(data.id);
      const [pixel] = await sharp((await stored(data.id))[0])
        .raw()
        .toBuffer();
      expect(pixel).toBeGreaterThan(250);
    }
  });

  test('ignores the preview an older page still sends', async () => {
    const form = client.photoForm(await fixture('plain.jpg'));
    form.set('thumb', new Blob(['not a picture'], { type: 'image/jpeg' }), 'thumb.jpg');
    const { status, data } = await client.api(user.cookie, 'POST', `/spaces/${user.spaceId}/photos`, form);
    expect(status).toBe(201);
    await expectClean(data.id);
  });
});

test("what isn't a photo is refused, and nothing of it is kept", async () => {
  const before = [await files(), await app.models.Photo.count()];
  const real = await picture(300, 300, { noise: { type: 'gaussian', mean: 120, sigma: 60 } })
    .jpeg()
    .toBuffer();
  const refused = {
    text: Buffer.from('<script>alert(1)</script>'),
    'an SVG': Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9"/></svg>',
    ),
    'a GIF': await picture(9, 9).gif().toBuffer(),
    'half a photo': real.subarray(0, real.length / 2),
    'a photo of 60 megapixels': await picture(10000, 6000).jpeg().toBuffer(),
  };
  for (const [what, bytes] of Object.entries(refused)) {
    const { status, data } = await upload(bytes);
    expect(status, what).toBe(400);
    expect(data.error.message, what).toBe('הקובץ אינו תמונה תקינה');
  }
  expect([await files(), await app.models.Photo.count()]).toEqual(before);
});

test('profile pictures and stories are cleaned the same way', async () => {
  const space = `/spaces/${user.spaceId}`;
  await client.ok(user.cookie, 'PUT', `${space}/profile/avatar`, client.photoForm(await fixture('with-gps.jpg')));
  const form = client.photoForm(await fixture('with-gps.jpg'));
  form.set('kind', 'photo');
  await client.ok(user.cookie, 'POST', `${space}/stories`, form);

  for (const purpose of ['avatar', 'story']) {
    const photo = await app.models.Photo.findOne({ where: { purpose } });
    expect(photo).toMatchObject({ width: 64, height: 48 });
    await expectClean(photo.id);
  }

  const stories = await app.models.Story.count();
  form.set('photo', new Blob(['not a picture'], { type: 'image/jpeg' }), 'photo.jpg');
  expect((await client.api(user.cookie, 'POST', `${space}/stories`, form)).status).toBe(400);
  expect(await app.models.Story.count()).toBe(stories);
});

test('photos stored before this are cleaned by photos:reprocess, only when told to', async () => {
  const ids = [];
  for (let i = 0; i < 3; i++) ids.push((await client.uploadPhoto(user, user.spaceId)).id);
  const [oldId, brokenId, cleanId] = ids;
  // As the browser's files used to be kept: just as they came.
  const original = await fixture('with-gps.jpg');
  await Promise.all([pathOf(oldId), pathOf(oldId, '.thumb')].map((file) => fs.writeFile(file, original)));
  await fs.writeFile(pathOf(brokenId), 'not a picture');
  const cleanBytes = await fs.readFile(pathOf(cleanId));
  const run = (...args) => runScript('scripts/reprocess-photos.js', {}, args);

  for (const args of [[], ['--dry-run'], ['--dry-run', '--yes']]) {
    expect((await run(...args)).stdout).toContain('To clean: 1\n');
    expect((await fs.readFile(pathOf(oldId))).equals(original)).toBe(true);
  }

  const { stdout } = await run('--yes');
  expect(stdout).toContain('Cleaned: 1\n');
  expect(stdout).toContain(`Failed, left as they are: 1 (${brokenId})`);
  await expectClean(oldId);
  expect(await fs.readFile(pathOf(brokenId), 'utf8')).toBe('not a picture');
  expect((await fs.readFile(pathOf(cleanId))).equals(cleanBytes)).toBe(true);
  expect((await run('--dry-run')).stdout).toContain('To clean: 0\n');
  expect(await app.models.Photo.count({ where: { id: ids } })).toBe(3);
  expect((await files()).filter((name) => name.endsWith('.part'))).toEqual([]);
});
