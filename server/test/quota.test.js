import fs from 'node:fs/promises';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, fixture } from './helpers/client.js';
import { runScript } from './helpers/process.js';

// Nobody fills the disk: a space has room for 1 MB of photos here, and uploads are counted by user.
let app, client, a, b, couple, big;
beforeAll(async () => {
  app = await startApp({ env: { STORAGE_QUOTA_MB: '1' } });
  client = createClient(app.baseUrl);
  a = await client.register('partner-a');
  b = await client.register('partner-b');
  couple = await client.pair(a, b);
  // Noise hardly compresses: about 0.4 MB as it is stored, so two fit and a third doesn't.
  const noise = { type: 'gaussian', mean: 120, sigma: 40 };
  big = await sharp({ create: { width: 1100, height: 900, channels: 3, background: '#000', noise } })
    .jpeg({ quality: 90 })
    .toBuffer();
});
afterAll(() => app.close());
beforeEach(async () => {
  const { Photo } = app.models;
  await Photo.destroy({ where: {} });
  await fs.rm(app.config.uploads.dir, { recursive: true, force: true });
});

const upload = (user, spaceId, image = big) =>
  client.api(user.cookie, 'POST', `/spaces/${spaceId}/photos`, client.photoForm(image));
const files = async () => (await fs.readdir(app.config.uploads.dir)).length;
const expectFull = ({ status, data }) => {
  expect(status).toBe(413);
  expect(data.error).toEqual({ message: 'נגמר המקום לתמונות ביומן הזה', details: { code: 'quota_exceeded' } });
};

test("a photo that doesn't fit is refused and nothing of it is kept; deleting one makes room", async () => {
  const first = await upload(a, a.spaceId);
  expect(first.status).toBe(201);
  expect((await upload(a, a.spaceId)).status).toBe(201);
  expectFull(await upload(a, a.spaceId));
  expect([await app.models.Photo.count(), await files()]).toEqual([2, 4]);
  // A small one still fits.
  expect((await upload(a, a.spaceId, await fixture('plain.jpg'))).status).toBe(201);

  await client.ok(a.cookie, 'DELETE', `/spaces/${a.spaceId}/photos/${first.data.id}`);
  expect((await upload(a, a.spaceId)).status).toBe(201);
});

test('what counts is what is on the disk, the preview too', async () => {
  const { data } = await upload(a, a.spaceId);
  const names = await fs.readdir(app.config.uploads.dir);
  const sizes = await Promise.all(names.map(async (name) => (await fs.stat(`${app.config.uploads.dir}/${name}`)).size));
  expect((await app.models.Photo.findByPk(data.id)).bytes).toBe(sizes[0] + sizes[1]);
});

test('uploads at the same moment do not all slip in', async () => {
  const results = await Promise.all(Array.from({ length: 6 }, () => upload(a, a.spaceId)));
  expect(results.map((r) => r.status).sort()).toEqual([201, 201, 413, 413, 413, 413]);
  expect([await app.models.Photo.count(), await files()]).toEqual([2, 4]);
});

test('each journal has its own room, shared by both partners, and a moved memory takes its photos along', async () => {
  const save = (photoId) => client.createMemory(a, a.spaceId, { title: 'יום אחד', photoIds: [photoId] });
  const memory = await save((await upload(a, a.spaceId)).data.id);
  await upload(a, a.spaceId);
  expectFull(await upload(a, a.spaceId));
  expect((await upload(b, couple.id)).status).toBe(201);

  await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/memories/${memory.id}/move`, { spaceId: couple.id });
  expect((await upload(a, a.spaceId)).status).toBe(201);
  expectFull(await upload(b, couple.id));
});

test('stories and profile pictures count too, and a refused story is not left without its picture', async () => {
  const space = `/spaces/${a.spaceId}`;
  await client.ok(a.cookie, 'PUT', `${space}/profile/avatar`, client.photoForm(big));
  await upload(a, a.spaceId);
  const story = client.photoForm(big);
  story.set('kind', 'photo');
  expectFull(await client.api(a.cookie, 'POST', `${space}/stories`, story));
  expect(await app.models.Story.count()).toBe(0);
  expectFull(await client.api(a.cookie, 'PUT', `${space}/profile/avatar`, client.photoForm(big)));
});

test('photos from before the quota count once photos:reprocess fills in their size', async () => {
  const { Photo } = app.models;
  await upload(a, a.spaceId);
  const second = await upload(a, a.spaceId);
  const { bytes } = await Photo.findByPk(second.data.id);
  await Photo.update({ bytes: null }, { where: {} });

  expect((await runScript('scripts/reprocess-photos.js')).stdout).toContain('Size to fill in: 2\n');
  expect(await Photo.count({ where: { bytes: null } })).toBe(2);
  expect((await runScript('scripts/reprocess-photos.js', {}, ['--yes'])).stdout).toContain('Size filled in: 2\n');
  expect((await Photo.findByPk(second.data.id)).bytes).toBe(bytes);
  expectFull(await upload(a, a.spaceId));
});

test('uploads are counted by user, wherever they come from, and enough for a large import', async () => {
  const remaining = async (user, address, path = 'photos', method = 'POST') => {
    const from = createClient(app.baseUrl, { headers: { 'x-forwarded-for': address } });
    const { headers } = await from.api(user.cookie, method, `/spaces/${user.spaceId}/${path}`, client.photoForm(null));
    const [, limit, left] = /limit=(\d+), remaining=(\d+)/.exec(headers.get('ratelimit'));
    expect(Number(limit)).toBeGreaterThanOrEqual(1000);
    return Number(left);
  };
  const before = await remaining(a, '203.0.113.1');
  const other = await remaining(b, '203.0.113.1');
  expect(await remaining(a, '203.0.113.2')).toBe(before - 1);
  expect(await remaining(a, '203.0.113.3', 'profile/avatar', 'PUT')).toBe(before - 2);
  expect(await remaining(a, '203.0.113.3', 'stories')).toBe(before - 3);
  expect(await remaining(b, '203.0.113.2')).toBe(other - 1);
});
