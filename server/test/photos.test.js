import fs from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, fixture } from './helpers/client.js';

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

const file = (user, spaceId, id, query = '') =>
  client.api(user?.cookie, 'GET', `/spaces/${spaceId}/photos/${id}/file${query}`);
const filesOf = async (id) => (await fs.readdir(app.config.uploads.dir)).filter((name) => name.startsWith(id)).sort();

describe('uploading', () => {
  test('keeps the photo, its preview and where it was taken; it belongs to no memory yet', async () => {
    const photo = await client.uploadPhoto(a, a.spaceId, { latitude: 32.08, longitude: 34.77, width: 9, height: 9 });
    // Its size is the real one, not what the sender said.
    expect(photo).toMatchObject({
      spaceId: a.spaceId,
      createdBy: a.id,
      latitude: 32.08,
      longitude: 34.77,
      width: 64,
      height: 48,
    });
    expect(photo.memoryId ?? null).toBeNull();
    expect(await filesOf(photo.id)).toEqual([`${photo.id}.jpg`, `${photo.id}.thumb.jpg`]);

    const full = await file(a, a.spaceId, photo.id);
    expect(full.status).toBe(200);
    expect(full.headers.get('content-type')).toBe('image/jpeg');
    expect(full.headers.get('cache-control')).toBe('private, max-age=2592000, immutable');
    const thumb = await file(a, a.spaceId, photo.id, '?size=thumb');
    expect(thumb.headers.get('content-type')).toBe('image/jpeg');
    expect(thumb.data.equals(full.data)).toBe(false);
  });

  test('needs an image and a real location', async () => {
    const jpeg = await fixture('plain.jpg');
    const upload = (form) => client.api(a.cookie, 'POST', `/spaces/${a.spaceId}/photos`, form);
    expect((await upload(client.photoForm(null, { takenOn: '2025-05-01' }))).status).toBe(400);
    expect((await upload(client.photoForm(jpeg, { latitude: 91 }))).status).toBe(400);
    const refused = await upload(client.photoForm(jpeg, {}, 'image/gif'));
    expect(refused.status).toBe(400);
    expect(refused.data.error.message).toBe('אפשר להעלות רק תמונות JPEG, PNG או WebP');
  });
});

describe('who can open a photo', () => {
  test('a personal photo opens for its owner only, through any address', async () => {
    const photo = await client.uploadPhoto(a, a.spaceId);
    for (const other of [b, stranger]) {
      expect((await file(other, a.spaceId, photo.id)).status).toBe(404);
      expect((await file(other, other.spaceId, photo.id)).status).toBe(404);
      expect((await client.api(other.cookie, 'GET', `/social/photos/${photo.id}/file`)).status).toBe(404);
      expect((await client.api(other.cookie, 'DELETE', `/spaces/${other.spaceId}/photos/${photo.id}`)).status).toBe(
        404,
      );
    }
    expect((await file(null, a.spaceId, photo.id)).status).toBe(401);
    expect((await client.api(null, 'GET', `/social/photos/${photo.id}/file`)).status).toBe(404);
    expect((await file(a, a.spaceId, photo.id)).status).toBe(200);
  });

  test('sharing a memory takes its photos along to the partner', async () => {
    const memory = await client.createMemoryWithPhoto(a, a.spaceId);
    const [photo] = memory.photos;
    expect((await file(b, couple.id, photo.id)).status).toBe(404);

    await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/memories/${memory.id}/move`, { spaceId: couple.id });
    expect((await file(b, couple.id, photo.id)).status).toBe(200);
    expect((await file(stranger, couple.id, photo.id)).status).toBe(404);
  });
});

describe('photos in memories', () => {
  test('a memory lists its photos oldest first, with where they were taken', async () => {
    const late = await client.uploadPhoto(a, a.spaceId, {
      takenAt: '2025-05-01T18:00:00Z',
      latitude: 31.77,
      longitude: 35.21,
    });
    const early = await client.uploadPhoto(a, a.spaceId, {
      takenAt: '2025-05-01T08:00:00Z',
      latitude: 32.08,
      longitude: 34.77,
    });
    const moments = [{ title: 'יום ארוך', date: '2025-05-01', photoIds: [late.id, early.id] }];
    await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/photo-import`, { moments });

    const memories = await client.ok(a.cookie, 'GET', `/spaces/${a.spaceId}/memories`);
    const { photos } = memories.find((m) => m.title === 'יום ארוך');
    expect(photos.map((p) => p.id)).toEqual([early.id, late.id]);
    expect(photos[0]).toMatchObject({ latitude: 32.08, longitude: 34.77 });

    // The same photos can't be saved into a second memory.
    expect((await client.api(a.cookie, 'POST', `/spaces/${a.spaceId}/photo-import`, { moments })).status).toBe(400);
  });

  test("someone else's photos can't be saved into a memory", async () => {
    const photo = await client.uploadPhoto(a, a.spaceId);
    const moments = [{ title: 'לא שלי', date: '2025-05-01', photoIds: [photo.id] }];
    const result = await client.api(stranger.cookie, 'POST', `/spaces/${stranger.spaceId}/photo-import`, { moments });
    expect(result.status).toBe(400);
    expect(await client.ok(stranger.cookie, 'GET', `/spaces/${stranger.spaceId}/memories`)).toEqual([]);
  });

  test('deleting a memory for good deletes its photos and their files', async () => {
    const memory = await client.createMemoryWithPhoto(a, a.spaceId);
    const [photo] = memory.photos;
    expect(await filesOf(photo.id)).toHaveLength(2);

    await client.ok(a.cookie, 'DELETE', `/spaces/${a.spaceId}/memories/${memory.id}`);
    expect(await filesOf(photo.id)).toHaveLength(2); // It can still be restored.
    await client.ok(a.cookie, 'DELETE', `/spaces/${a.spaceId}/trash/memories/${memory.id}`);
    expect((await file(a, a.spaceId, photo.id)).status).toBe(404);
    expect(await filesOf(photo.id)).toEqual([]);
    expect(await app.models.Photo.findByPk(photo.id)).toBeNull();
  });

  test('deleting one photo deletes its files', async () => {
    const photo = await client.uploadPhoto(a, a.spaceId);
    expect((await client.api(a.cookie, 'DELETE', `/spaces/${a.spaceId}/photos/${photo.id}`)).status).toBe(204);
    expect(await filesOf(photo.id)).toEqual([]);
  });
});
