import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, fixture } from './helpers/client.js';

// Photos joined to a memory by hand: which ones, in what order, and whose.
let app, client, a, b, stranger, couple;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('partner-a');
  b = await client.register('partner-b');
  stranger = await client.register('stranger');
  couple = await client.pair(a, b);
});
afterAll(() => app.close());

const FIELDS = { title: 'פיקניק', date: '2025-05-01' };
const path = (spaceId, id = '') => `/spaces/${spaceId}/memories${id && `/${id}`}`;
const photosOf = async (user, spaceId, id) =>
  (await client.ok(user.cookie, 'GET', path(spaceId, id))).photos.map((p) => p.id);
const filesOf = async (id) => (await fs.readdir(app.config.uploads.dir)).filter((name) => name.startsWith(id));
const upload = async (user, spaceId, count) => {
  const ids = [];
  // Each was taken before the one uploaded ahead of it, so the order below is never just the order of time.
  for (let i = 0; i < count; i++)
    ids.push((await client.uploadPhoto(user, spaceId, { takenAt: `2025-05-01T${20 - i}:00:00Z` })).id);
  return ids;
};

test('a new memory has its photos in the order chosen, everywhere it shows', async () => {
  const photoIds = await upload(a, a.spaceId, 3);
  const memory = await client.createMemory(a, a.spaceId, { photoIds });
  expect(await photosOf(a, a.spaceId, memory.id)).toEqual(photoIds);
  const list = await client.ok(a.cookie, 'GET', path(a.spaceId));
  expect(list.find((m) => m.id === memory.id).photos.map((p) => p.id)).toEqual(photoIds);

  await client.ok(a.cookie, 'PATCH', `${path(a.spaceId, memory.id)}/visibility`, { visibility: 'link' });
  const shared = await client.ok(null, 'GET', `/social/memories/${memory.id}`);
  expect(shared.photos.map((p) => p.id)).toEqual(photoIds);
});

test('another cover, a photo added and a photo removed are one change; the removed one waits in the trash', async () => {
  const [first, second, third, late] = await upload(a, a.spaceId, 4);
  const memory = await client.createMemory(a, a.spaceId, { photoIds: [first, second, third] });

  await client.edit(a, path(a.spaceId, memory.id), {
    title: 'פיקניק בפארק',
    photoIds: [third, first, late],
  });
  expect(await photosOf(a, a.spaceId, memory.id)).toEqual([third, first, late]);
  expect((await app.models.Photo.findByPk(second)).memoryId).toBeNull();
  expect(await filesOf(second)).toHaveLength(2);
  const trash = await client.ok(a.cookie, 'GET', `/spaces/${a.spaceId}/trash`);
  expect(trash.photos.map((p) => p.id)).toEqual([second]);
  expect(await filesOf(first)).toHaveLength(2);

  // Photos that aren't mentioned stay, and an empty list leaves none.
  await client.edit(a, path(a.spaceId, memory.id), { title: 'שם אחר' });
  expect(await photosOf(a, a.spaceId, memory.id)).toEqual([third, first, late]);
  await client.edit(a, path(a.spaceId, memory.id), { photoIds: [] });
  expect(await photosOf(a, a.spaceId, memory.id)).toEqual([]);
});

test('photos uploaded in the personal journal go along when the memory is written in the shared one', async () => {
  const photoIds = await upload(a, a.spaceId, 2);
  const memory = await client.createMemory(a, couple.id, { photoIds });
  expect(await photosOf(b, couple.id, memory.id)).toEqual(photoIds);
  expect((await client.api(b.cookie, 'GET', `/spaces/${couple.id}/photos/${photoIds[0]}/file`)).status).toBe(200);

  // The partner can change it too.
  const [theirs] = await upload(b, couple.id, 1);
  await client.edit(b, path(couple.id, memory.id), { photoIds: [theirs, photoIds[1]] });
  expect(await photosOf(a, couple.id, memory.id)).toEqual([theirs, photoIds[1]]);
});

describe('photos that are not for this memory are refused, and nothing changes', () => {
  test.each([
    ["a stranger's", async () => (await upload(stranger, stranger.spaceId, 1))[0]],
    ["the partner's, from their personal journal", async () => (await upload(b, b.spaceId, 1))[0]],
    ["the partner's, not saved yet", async () => (await upload(b, couple.id, 1))[0]],
    ['of another memory', async () => (await client.createMemoryWithPhoto(a, a.spaceId)).photos[0].id],
    ['one that does not exist', async () => '00000000-0000-4000-8000-000000000000'],
  ])('%s', async (_whose, foreign) => {
    const [mine, waiting] = await upload(a, a.spaceId, 2);
    const memory = await client.createMemory(a, a.spaceId, { photoIds: [mine] });
    const id = await foreign();
    const before = await app.models.Photo.findByPk(id, { raw: true });
    const count = await app.models.Memory.count();

    const photoIds = [waiting, id];
    expect(
      (
        await client.api(a.cookie, 'PATCH', path(a.spaceId, memory.id), {
          title: 'לא יישמר',
          photoIds,
          revision: memory.revision,
        })
      ).status,
    ).toBe(400);
    expect((await client.api(a.cookie, 'POST', path(a.spaceId), { ...FIELDS, photoIds })).status).toBe(400);

    expect(await client.ok(a.cookie, 'GET', path(a.spaceId, memory.id))).toMatchObject({
      title: 'פיקניק',
      photos: [{ id: mine }],
    });
    expect(await app.models.Memory.count()).toBe(count);
    expect(await app.models.Photo.findByPk(id, { raw: true })).toEqual(before);
    expect((await app.models.Photo.findByPk(waiting)).memoryId).toBeNull();
  });

  test('a profile picture, the same photo twice, or what is no id at all', async () => {
    const [mine] = await upload(a, a.spaceId, 1);
    const avatar = await app.models.Photo.create({ spaceId: a.spaceId, createdBy: a.id, purpose: 'avatar' });
    for (const photoIds of [[avatar.id], [mine, mine], ['nope'], 'nope']) {
      expect((await client.api(a.cookie, 'POST', path(a.spaceId), { ...FIELDS, photoIds })).status).toBe(400);
    }
  });
});

test('fifty photos at most are added by hand, and a larger memory from an import can still be changed', async () => {
  const rows = await app.models.Photo.bulkCreate(
    Array.from({ length: 52 }, () => ({ spaceId: a.spaceId, createdBy: a.id })),
  );
  const ids = rows.map((row) => row.id);
  const refused = await client.api(a.cookie, 'POST', path(a.spaceId), { ...FIELDS, photoIds: ids.slice(0, 51) });
  expect(refused.status).toBe(400);
  expect(refused.data.error.message).toContain('50');

  const moments = [{ ...FIELDS, title: 'טיול ארוך', photoIds: ids }];
  await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/photo-import`, { moments });
  const memory = await app.models.Memory.findOne({ where: { title: 'טיול ארוך' } });
  await client.edit(a, path(a.spaceId, memory.id), { photoIds: ids.slice(1) });
  expect(await photosOf(a, a.spaceId, memory.id)).toEqual(ids.slice(1));
});

describe('a photo that is sent again', () => {
  const send = async (user, spaceId, uploadKey) =>
    client.api(
      user.cookie,
      'POST',
      `/spaces/${spaceId}/photos`,
      client.photoForm(await fixture('with-gps.jpg'), { uploadKey, takenOn: '2025-05-01' }),
    );
  const count = (spaceId) => app.models.Photo.count({ where: { spaceId } });

  test('with the same key is the photo already stored, one after the other or at once', async () => {
    const key = randomUUID();
    const allFiles = async () => (await fs.readdir(app.config.uploads.dir)).length;
    const [before, files] = [await count(a.spaceId), await allFiles()];
    const first = await send(a, a.spaceId, key);
    expect(first.status).toBe(201);
    expect((await send(a, a.spaceId, key)).data.id).toBe(first.data.id);
    expect(await count(a.spaceId)).toBe(before + 1);

    const both = randomUUID();
    const answers = await Promise.all([1, 2, 3].map(() => send(a, a.spaceId, both)));
    expect(new Set(answers.map((answer) => answer.data.id)).size).toBe(1);
    expect(await count(a.spaceId)).toBe(before + 2);
    expect(await allFiles()).toBe(files + 4); // Two photos, each with its preview
  });

  test('a key says nothing about the photos of someone else', async () => {
    const key = randomUUID();
    const mine = await send(a, couple.id, key);
    const theirs = await send(b, couple.id, key);
    expect(theirs.status).toBe(201);
    expect(theirs.data.id).not.toBe(mine.data.id);
    expect((await send(a, a.spaceId, 'nope')).status).toBe(400);
  });

  test('which photos still wait is told only to whoever uploaded them', async () => {
    const [waiting, saved] = await upload(a, couple.id, 2);
    await client.createMemory(a, couple.id, { photoIds: [saved] });
    const ask = async (user, spaceId) =>
      client.api(user.cookie, 'POST', `/spaces/${spaceId}/photos/staged`, { photoIds: [waiting, saved] });
    expect((await ask(a, couple.id)).data.map((photo) => photo.id)).toEqual([waiting]);
    expect((await ask(b, couple.id)).data).toEqual([]);
    expect((await ask(a, a.spaceId)).data).toEqual([]);
    expect((await ask(stranger, couple.id)).status).toBe(404);
  });
});

test("the place's name is for the journal's members, and empty when places aren't looked up", async () => {
  const { id } = await client.uploadPhoto(a, a.spaceId, { latitude: 32.08, longitude: 34.77 });
  expect(await client.ok(a.cookie, 'GET', `/spaces/${a.spaceId}/photos/${id}/place`)).toEqual({ place: null });
  expect((await client.api(b.cookie, 'GET', `/spaces/${a.spaceId}/photos/${id}/place`)).status).toBe(404);
  expect((await client.api(b.cookie, 'GET', `/spaces/${b.spaceId}/photos/${id}/place`)).status).toBe(404);
});

// Last: it takes the database back to before that migration, and forward again.
test('memories from before keep the order they had, by when each photo was taken', async () => {
  const photoIds = await upload(a, a.spaceId, 3);
  const memory = await client.createMemory(a, a.spaceId, { photoIds });
  const { runMigrations } = await import('../src/db/runMigrations.js');
  const [indexes] = await app.models.sequelize.query(
    "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'photos' ORDER BY name",
  );

  let reverted;
  do [reverted] = await runMigrations('down');
  while (reverted && reverted.name !== '0011-photo-order.js');
  expect(reverted).toBeDefined();
  await runMigrations('up');
  expect(await photosOf(a, a.spaceId, memory.id)).toEqual([...photoIds].reverse());
  expect(await app.models.Photo.count({ where: { memoryId: null, position: 0 } })).toBe(0);
  expect(
    (
      await app.models.sequelize.query(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'photos' ORDER BY name",
      )
    )[0],
  ).toEqual(indexes);
});
