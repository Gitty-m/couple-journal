import fs from 'node:fs/promises';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// A photo taken out of a memory waits in the trash, like a deleted memory: either partner can put it back.
let app, client, a, b, stranger, couple;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('partner-a');
  b = await client.register('partner-b', { name: 'יואב' });
  stranger = await client.register('stranger');
  couple = await client.pair(a, b);
});
afterAll(() => app.close());

const memoryPath = (spaceId, id) => `/spaces/${spaceId}/memories/${id}`;
const photosOf = async (user, spaceId, id) =>
  (await client.ok(user.cookie, 'GET', memoryPath(spaceId, id))).photos.map((p) => p.id);
const filesOf = async (id) => (await fs.readdir(app.config.uploads.dir)).filter((name) => name.startsWith(id));
const trashOf = (user, spaceId) => client.ok(user.cookie, 'GET', `/spaces/${spaceId}/trash`);
const upload = async (user, spaceId, count) => {
  const ids = [];
  for (let i = 0; i < count; i++) ids.push((await client.uploadPhoto(user, spaceId)).id);
  return ids;
};

/** A shared memory with photos `a` uploaded, from which `b` takes the first one out. */
async function photoTakenOut() {
  const photoIds = await upload(a, couple.id, 2);
  const memory = await client.createMemory(a, couple.id, { title: 'ים', photoIds });
  await client.edit(b, memoryPath(couple.id, memory.id), { photoIds: [photoIds[1]] });
  return { memory, removed: photoIds[0], kept: photoIds[1] };
}

test("a photo the partner took out of a memory waits in both partners' trash, with its file", async () => {
  const { memory, removed } = await photoTakenOut();
  expect(await filesOf(removed)).toHaveLength(2);
  for (const user of [a, b]) {
    const photos = (await trashOf(user, couple.id)).photos.filter((p) => p.id === removed);
    expect(photos).toEqual([
      expect.objectContaining({ id: removed, memoryId: memory.id, memoryTitle: 'ים', daysLeft: 30 }),
    ]);
  }
  expect((await trashOf(a, couple.id)).photos.find((p) => p.id === removed).deletedByName).toBe('יואב');
  // Its owner can still open it from the trash, and no one else.
  expect((await client.api(a.cookie, 'GET', `/spaces/${couple.id}/photos/${removed}/file`)).status).toBe(200);
  expect((await client.api(stranger.cookie, 'GET', `/spaces/${couple.id}/photos/${removed}/file`)).status).toBe(404);
  expect((await trashOf(stranger, stranger.spaceId)).photos).toEqual([]);
});

test('restoring puts it back at the end of its memory, for both', async () => {
  const { memory, removed, kept } = await photoTakenOut();
  await client.ok(a.cookie, 'POST', `/spaces/${couple.id}/photos/${removed}/restore`);
  expect(await photosOf(b, couple.id, memory.id)).toEqual([kept, removed]);
  expect((await trashOf(a, couple.id)).photos.map((p) => p.id)).not.toContain(removed);
  // An edit opened before the restore sees that the memory changed.
  const stale = await client.api(b.cookie, 'PATCH', memoryPath(couple.id, memory.id), {
    title: 'ישן',
    revision: memory.revision + 1,
  });
  expect(stale.status).toBe(409);
});

test('deleting it for good removes its files; a stranger can do neither', async () => {
  const { removed } = await photoTakenOut();
  for (const [method, url] of [
    ['POST', `/spaces/${couple.id}/photos/${removed}/restore`],
    ['DELETE', `/spaces/${couple.id}/trash/photos/${removed}`],
    ['POST', `/spaces/${stranger.spaceId}/photos/${removed}/restore`],
    ['DELETE', `/spaces/${stranger.spaceId}/trash/photos/${removed}`],
  ])
    expect((await client.api(stranger.cookie, method, url)).status).toBe(404);
  await client.ok(a.cookie, 'DELETE', `/spaces/${couple.id}/trash/photos/${removed}`); // whoever uploaded it
  expect(await filesOf(removed)).toEqual([]);
  expect(await app.models.Photo.findByPk(removed)).toBeNull();
});

test('a photo in the trash is no upload waiting to be saved: no import or memory can take it', async () => {
  const { removed } = await photoTakenOut();
  const waiting = await client.ok(a.cookie, 'POST', `/spaces/${couple.id}/photos/staged`, { photoIds: [removed] });
  expect(waiting).toEqual([]);
  expect((await client.api(a.cookie, 'DELETE', `/spaces/${couple.id}/photos/${removed}`)).status).toBe(404);
  const moments = [{ title: 'שוב', date: '2025-05-01', photoIds: [removed] }];
  expect((await client.api(a.cookie, 'POST', `/spaces/${couple.id}/photo-import`, { moments })).status).toBe(400);
  // Even after a month, when unsaved uploads are cleaned up. One of a draft, which lives as long, still waits.
  const uploads = [await client.uploadPhoto(a, couple.id), await client.uploadPhoto(a, couple.id)].map((p) => p.id);
  const madeDaysAgo = (id, days) =>
    app.models.Photo.update({ createdAt: new Date(Date.now() - days * 86_400_000) }, { where: { id }, silent: true });
  await Promise.all([madeDaysAgo(removed, 31), madeDaysAgo(uploads[0], 31), madeDaysAgo(uploads[1], 29)]);
  const { photoService } = await import('../src/services/photo.service.js');
  await photoService.removeAbandoned();
  expect(await filesOf(removed)).toHaveLength(2);
  const still = await client.ok(a.cookie, 'POST', `/spaces/${couple.id}/photos/staged`, { photoIds: uploads });
  expect(still.map((photo) => photo.id)).toEqual([uploads[1]]);
});

test('after 30 days it is deleted for good; if its memory is gone, it is deleted with it', async () => {
  const first = await photoTakenOut();
  await app.models.Photo.update(
    { removedAt: new Date(Date.now() - 31 * 86_400_000) },
    { where: { id: first.removed } },
  );
  const { trashService } = await import('../src/services/trash.service.js');
  await trashService.removeExpired();
  expect(await filesOf(first.removed)).toEqual([]);

  const second = await photoTakenOut();
  await client.ok(a.cookie, 'DELETE', memoryPath(couple.id, second.memory.id));
  // While its memory is in the trash, it can't go back on its own.
  expect((await client.api(a.cookie, 'POST', `/spaces/${couple.id}/photos/${second.removed}/restore`)).status).toBe(
    409,
  );
  await client.ok(a.cookie, 'DELETE', `/spaces/${couple.id}/trash/memories/${second.memory.id}`);
  expect(await filesOf(second.removed)).toEqual([]);
});
