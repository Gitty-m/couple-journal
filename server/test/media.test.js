import fs from 'node:fs/promises';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// A memory's voice recordings and videos: only what really is one, only for the journal's members.
let app, client, a, b, couple, stranger, storage;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('media-a', { name: 'נועה' });
  b = await client.register('media-b', { name: 'יואב' });
  couple = await client.pair(a, b);
  stranger = await client.register('media-c');
  ({ photoStorage: storage } = await import('../src/services/photoStorage.service.js'));
});
afterAll(() => app.close());

/** The first bytes of each kind of file, then some more. */
const FILES = {
  m4a: Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypM4A '), Buffer.alloc(200, 7)]),
  mp4: Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypisom'), Buffer.alloc(200, 7)]),
  webm: Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(200, 7)]),
  mp3: Buffer.concat([Buffer.from('ID3'), Buffer.alloc(200, 7)]),
  html: Buffer.from('<html><script>alert(1)</script></html>'),
};

function upload(user, spaceId, content, kind, type = 'application/octet-stream') {
  const form = new FormData();
  form.set('kind', kind);
  form.set('file', new Blob([content], { type }), 'x');
  return client.api(user.cookie, 'POST', `/spaces/${spaceId}/media`, form);
}

test('a recording or a video is stored, played back with its own type, and saved into a memory', async () => {
  const voice = await upload(a, couple.id, FILES.m4a, 'audio', 'text/html');
  expect(voice.status).toBe(201);
  expect(voice.data).toMatchObject({ kind: 'audio', mime: 'audio/mp4' });
  const video = await upload(a, couple.id, FILES.webm, 'video');
  expect(video.data).toMatchObject({ kind: 'video', mime: 'video/webm' });

  const memory = await client.createMemory(a, couple.id, { mediaIds: [video.data.id, voice.data.id] });
  const got = await client.ok(b.cookie, 'GET', `/spaces/${couple.id}/memories/${memory.id}`);
  expect(got.media.map((m) => [m.id, m.kind])).toEqual([
    [video.data.id, 'video'],
    [voice.data.id, 'audio'],
  ]);

  const file = await client.api(b.cookie, 'GET', `/spaces/${couple.id}/media/${voice.data.id}/file`);
  expect(file.status).toBe(200);
  expect(file.headers.get('content-type')).toBe('audio/mp4');
  expect(file.headers.get('x-content-type-options')).toBe('nosniff');
  expect(file.headers.get('content-security-policy')).toContain('sandbox');
  expect(Buffer.compare(file.data, FILES.m4a)).toBe(0);
  // Part of it, for seeking in a video
  const part = await fetch(`${app.baseUrl}/spaces/${couple.id}/media/${video.data.id}/file`, {
    headers: { cookie: a.cookie, range: 'bytes=0-3' },
  });
  expect(part.status).toBe(206);

  // Taken out in an edit by the partner: it waits in the trash for both, file and all, and comes back
  await client.ok(b.cookie, 'PATCH', `/spaces/${couple.id}/memories/${memory.id}`, {
    mediaIds: [voice.data.id],
    revision: got.revision,
  });
  await fs.access(storage.mediaPathFor(video.data.id));
  const left = await client.ok(a.cookie, 'GET', `/spaces/${couple.id}/memories/${memory.id}`);
  expect(left.media.map((m) => m.id)).toEqual([voice.data.id]);
  const trash = await client.ok(a.cookie, 'GET', `/spaces/${couple.id}/trash`);
  expect(trash.media).toMatchObject([
    { id: video.data.id, kind: 'video', memoryTitle: memory.title, deletedByName: 'יואב' },
  ]);
  // Only whoever added it deletes it for good before its 30 days
  expect((await client.api(b.cookie, 'DELETE', `/spaces/${couple.id}/trash/media/${video.data.id}`)).status).toBe(403);
  expect(
    (await client.api(stranger.cookie, 'POST', `/spaces/${stranger.spaceId}/media/${video.data.id}/restore`)).status,
  ).toBe(404);
  await client.ok(b.cookie, 'POST', `/spaces/${couple.id}/media/${video.data.id}/restore`);
  const back = await client.ok(a.cookie, 'GET', `/spaces/${couple.id}/memories/${memory.id}`);
  expect(back.media.map((m) => m.id)).toEqual([voice.data.id, video.data.id]);
  expect(back.revision).toBe(left.revision + 1);

  // Deleted for good from the trash: the file goes
  await client.ok(a.cookie, 'PATCH', `/spaces/${couple.id}/memories/${memory.id}`, {
    mediaIds: [voice.data.id],
    revision: back.revision,
  });
  await client.ok(a.cookie, 'DELETE', `/spaces/${couple.id}/trash/media/${video.data.id}`);
  await expect(fs.access(storage.mediaPathFor(video.data.id))).rejects.toThrow();
  expect((await client.ok(a.cookie, 'GET', `/spaces/${couple.id}/trash`)).media).toEqual([]);
});

test("what isn't a recording or a video is refused, whatever it calls itself", async () => {
  expect((await upload(a, a.spaceId, FILES.html, 'audio', 'audio/mpeg')).status).toBe(400);
  expect((await upload(a, a.spaceId, FILES.mp3, 'video')).status).toBe(400); // a sound is no video
  expect((await upload(a, a.spaceId, FILES.mp4, 'picture')).status).toBe(400);
  expect((await upload(a, a.spaceId, FILES.mp3, 'audio')).data).toMatchObject({ mime: 'audio/mpeg' });
});

test("someone outside the journal can't play, save or delete it", async () => {
  const { data } = await upload(a, a.spaceId, FILES.mp3, 'audio');
  expect((await client.api(stranger.cookie, 'GET', `/spaces/${a.spaceId}/media/${data.id}/file`)).status).toBe(404);
  expect((await client.api(stranger.cookie, 'GET', `/spaces/${stranger.spaceId}/media/${data.id}/file`)).status).toBe(
    404,
  );
  const theirs = await client.api(stranger.cookie, 'POST', `/spaces/${stranger.spaceId}/memories`, {
    title: 'גניבה',
    date: '2025-01-01',
    mediaIds: [data.id],
  });
  expect(theirs.status).toBe(400);
  expect((await client.api(stranger.cookie, 'DELETE', `/spaces/${stranger.spaceId}/media/${data.id}`)).status).toBe(
    404,
  );
  expect((await client.api(null, 'GET', `/spaces/${a.spaceId}/media/${data.id}/file`)).status).toBe(401);
});

test('a draft is told which of its recordings still wait, and they wait as long as a draft does', async () => {
  const { MemoryMedia } = await import('../src/models/index.js');
  const { mediaService } = await import('../src/services/media.service.js');
  const { data: kept } = await upload(a, a.spaceId, FILES.mp3, 'audio');
  const { data: old } = await upload(a, a.spaceId, FILES.mp3, 'audio');
  const daysAgo = (days) => new Date(Date.now() - days * 86_400_000);
  await MemoryMedia.update({ createdAt: daysAgo(29) }, { where: { id: kept.id }, silent: true });
  await MemoryMedia.update({ createdAt: daysAgo(31) }, { where: { id: old.id }, silent: true });
  await mediaService.removeAbandoned();
  const ask = (user, mediaIds) => client.api(user.cookie, 'POST', `/spaces/${user.spaceId}/media/staged`, { mediaIds });
  expect((await ask(a, [kept.id, old.id])).data.map((m) => m.id)).toEqual([kept.id]);
  expect((await ask(stranger, [kept.id])).data).toEqual([]);
  expect((await ask(a, ['nonsense'])).status).toBe(400);
});

test('a memory deleted for good takes its recordings, files and all; the copy and a restore keep them', async () => {
  const { data } = await upload(a, a.spaceId, FILES.mp3, 'audio');
  const memory = await client.createMemory(a, a.spaceId, { title: 'עם הקלטה', mediaIds: [data.id] });

  const zip = Buffer.from(
    await (await fetch(`${app.baseUrl}/users/me/export`, { headers: { cookie: a.cookie } })).arrayBuffer(),
  );
  const c = await client.register('media-d');
  const form = new FormData();
  form.set('archive', new Blob([zip], { type: 'application/zip' }), 'copy.zip');
  const restored = await client.api(c.cookie, 'POST', '/users/me/restore', form);
  expect(restored.data).toMatchObject({ media: 1, missingMedia: 0 });
  const [back] = (await client.ok(c.cookie, 'GET', `/spaces/${c.spaceId}/memories`)).filter(
    (m) => m.title === 'עם הקלטה',
  );
  expect(back.media).toMatchObject([{ kind: 'audio', mime: 'audio/mpeg' }]);

  await client.ok(a.cookie, 'DELETE', `/spaces/${a.spaceId}/memories/${memory.id}`);
  await client.ok(a.cookie, 'DELETE', `/spaces/${a.spaceId}/trash/memories/${memory.id}`);
  await expect(fs.access(storage.mediaPathFor(data.id))).rejects.toThrow();
});

test('recordings take room from the journal like photos do', async () => {
  const { config } = await import('../src/config/index.js');
  const was = config.uploads.quotaBytes;
  config.uploads.quotaBytes = 300;
  try {
    expect((await upload(b, b.spaceId, FILES.mp3, 'audio')).status).toBe(201);
    expect((await upload(b, b.spaceId, FILES.mp3, 'audio')).status).toBe(413);
  } finally {
    config.uploads.quotaBytes = was;
  }
});

test('the size of a copy counts the recordings and videos in it, and not the ones left out', async () => {
  const summary = () => client.ok(stranger.cookie, 'GET', '/users/me/export/summary');
  const before = await summary();
  const saved = await upload(stranger, stranger.spaceId, FILES.webm, 'video');
  await upload(stranger, stranger.spaceId, FILES.webm, 'video'); // in no memory
  await client.createMemory(stranger, stranger.spaceId, { mediaIds: [saved.data.id] });
  expect(await summary()).toMatchObject({ media: before.media + 1, bytes: before.bytes + FILES.webm.length });
});

test('a memory holds ten recordings and videos at most', async () => {
  const ids = [];
  for (let i = 0; i < 11; i += 1) ids.push((await upload(a, a.spaceId, FILES.mp3, 'audio')).data.id);
  const refused = await client.api(a.cookie, 'POST', `/spaces/${a.spaceId}/memories`, {
    title: 'הרבה הקלטות',
    date: '2025-05-01',
    mediaIds: ids,
  });
  expect(refused.status).toBe(400);
  expect(refused.data.error.message).toContain('10');
  const memory = await client.createMemory(a, a.spaceId, { mediaIds: ids.slice(0, 10) });
  expect((await client.ok(a.cookie, 'GET', `/spaces/${a.spaceId}/memories/${memory.id}`)).media).toHaveLength(10);
});
