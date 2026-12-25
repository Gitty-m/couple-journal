import { afterAll, beforeAll, expect, test } from 'vitest';
import yazl from 'yazl';
import { buffer } from 'node:stream/consumers';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// Restoring from a copy (the export's zip): each journal back into the user's journal of the same kind.
let app, client, a, b, couple, archive;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('restore-a', { name: 'דנה' });
  b = await client.register('restore-b', { name: 'יואב' });
  couple = await client.pair(a, b);
  const photo = await client.uploadPhoto(a, a.spaceId);
  await client.createMemory(a, a.spaceId, { title: 'רק שלי', date: '2025-03-01', place: 'גליל', photoIds: [photo.id] });
  await client.createMemory(b, couple.id, { title: 'ביחד בים', date: '2025-06-01' });
  const event = { title: 'יום נישואין', type: 'anniversary', date: '2020-06-14', yearly: true };
  await client.ok(a.cookie, 'POST', `/spaces/${couple.id}/events`, event);
  await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/ideas`, { category: 'dates', text: 'קרמיקה' });
  const res = await fetch(`${app.baseUrl}/users/me/export`, { headers: { cookie: a.cookie } });
  archive = Buffer.from(await res.arrayBuffer());
});
afterAll(() => app.close());

function restore(user, data, name = 'copy.zip') {
  const form = new FormData();
  form.set('archive', new Blob([data], { type: 'application/zip' }), name);
  return client.api(user?.cookie ?? null, 'POST', '/users/me/restore', form);
}

async function zipOf(files) {
  const zip = new yazl.ZipFile();
  for (const [name, content] of Object.entries(files)) zip.addBuffer(Buffer.from(content), name);
  zip.end();
  return buffer(zip.outputStream);
}

test('a new account gets its personal journal back, photos and all; the couple part waits for a couple', async () => {
  const c = await client.register('restore-c', { name: 'דנה' });
  const res = await restore(c, archive);
  expect(res.status).toBe(200);
  expect(res.data).toMatchObject({ memories: 1, photos: 1, ideas: 1, events: 0, noCouple: true, full: false });
  const [memory] = await client.ok(c.cookie, 'GET', `/spaces/${c.spaceId}/memories`);
  expect(memory).toMatchObject({ title: 'רק שלי', date: '2025-03-01', place: 'גליל', visibility: 'private' });
  expect(memory.photos).toHaveLength(1);
  const thumb = await client.api(c.cookie, 'GET', `/spaces/${c.spaceId}/photos/${memory.photos[0].id}/file?size=thumb`);
  expect(thumb.status).toBe(200);
  expect(await client.ok(c.cookie, 'GET', `/spaces/${c.spaceId}/ideas`)).toMatchObject([{ text: 'קרמיקה' }]);

  // Twice adds nothing
  expect((await restore(c, archive)).data).toMatchObject({ memories: 0, photos: 0, ideas: 0, alreadyThere: 2 });
});

test('into my own journals again, only what is missing comes back', async () => {
  const [gone] = await client.ok(b.cookie, 'GET', `/spaces/${couple.id}/memories`);
  await client.ok(b.cookie, 'DELETE', `/spaces/${couple.id}/memories/${gone.id}`);
  const res = await restore(a, archive);
  expect(res.data).toMatchObject({ memories: 1, events: 0, ideas: 0, alreadyThere: 3, noCouple: false });
  const titles = (await client.ok(a.cookie, 'GET', `/spaces/${couple.id}/memories`)).map((m) => m.title);
  expect(titles).toContain('ביחד בים');
});

test("anything that isn't a copy is refused, and broken items are skipped, never stored", async () => {
  const d = await client.register('restore-d');
  expect((await restore(d, Buffer.from('not a zip at all'))).status).toBe(400);
  expect((await restore(d, await zipOf({ 'other.txt': 'hello' }))).data.error.message).toMatch(/לא עותק/);
  expect((await restore(d, await zipOf({ 'data.json': '{"journals": "no"}' }))).status).toBe(400);

  const data = {
    journals: [
      {
        type: 'personal',
        memories: [
          { title: '', date: '2025-01-01' }, // no title
          { title: 'בלי תאריך' },
          {
            title: 'תמונה שבורה',
            date: '2025-01-02',
            photos: [{ file: 'photos/x.jpg' }, { file: '../../etc/passwd' }],
          },
          { title: '<b id="mk">', date: '2025-01-03', visibility: 'public', spaceId: a.spaceId },
        ],
        events: [{ title: 'x', type: 'nope', date: '2025-01-01' }],
        ideas: [{ category: 'dates', text: 'x'.repeat(600) }],
      },
    ],
  };
  const res = await restore(d, await zipOf({ 'data.json': JSON.stringify(data), 'photos/x.jpg': 'not an image' }));
  expect(res.data).toMatchObject({ memories: 2, photos: 0, missingPhotos: 2, skipped: 4 });
  const mine = await client.ok(d.cookie, 'GET', `/spaces/${d.spaceId}/memories`);
  expect(mine.map((m) => m.title).sort()).toEqual(['<b id="mk">', 'תמונה שבורה']);
  expect(mine.every((m) => m.visibility === 'private' && m.spaceId === d.spaceId)).toBe(true);
});

test('only for someone signed in, and only a zip', async () => {
  expect((await restore(null, archive)).status).toBe(401);
  const form = new FormData();
  form.set('archive', new Blob(['x'], { type: 'image/png' }), 'x.png');
  expect((await client.api(a.cookie, 'POST', '/users/me/restore', form)).status).toBe(400);
});

test('two of the same name and date in a copy both come back, and only once', async () => {
  const e = await client.register('restore-e');
  const twice = { title: 'יום בתל אביב', date: '2026-07-10' };
  const data = {
    journals: [
      {
        type: 'personal',
        memories: [
          { ...twice, text: 'בבוקר' },
          { ...twice, text: 'בערב' },
        ],
        ideas: [
          { category: 'dates', text: 'סדנה' },
          { category: 'dates', text: 'סדנה' },
        ],
      },
    ],
  };
  const copy = await zipOf({ 'data.json': JSON.stringify(data) });
  expect((await restore(e, copy)).data).toMatchObject({ memories: 2, ideas: 2, alreadyThere: 0 });
  const texts = (await client.ok(e.cookie, 'GET', `/spaces/${e.spaceId}/memories`)).map((m) => m.text).sort();
  expect(texts).toEqual(['בבוקר', 'בערב']);
  expect((await restore(e, copy)).data).toMatchObject({ memories: 0, ideas: 0, alreadyThere: 4 });
});
