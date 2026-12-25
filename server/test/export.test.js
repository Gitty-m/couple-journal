import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { buffer } from 'node:stream/consumers';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import yauzl from 'yauzl';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// The copy a user takes of their journals: all of what they may read, and nothing of what they may not.
let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

const download = (user) => fetch(`${app.baseUrl}/users/me/export`, { headers: { cookie: user.cookie } });

/** The files of a ZIP, as a Map of name → content. */
async function unzip(data) {
  const files = new Map();
  const zip = await yauzl.fromBufferPromise(data, { lazyEntries: true });
  for await (const entry of zip.eachEntry())
    files.set(entry.fileName, await buffer(await zip.openReadStreamPromise(entry)));
  return files;
}
async function exportOf(user) {
  const response = await download(user);
  expect(response.status).toBe(200);
  const files = await unzip(Buffer.from(await response.arrayBuffer()));
  const names = [...files.keys()];
  return {
    headers: response.headers,
    files,
    photos: names.filter((name) => name.startsWith('photos/')),
    page: String(files.get('index.html')),
    data: JSON.parse(files.get('data.json')),
  };
}

describe('a copy of the journals', () => {
  let a, b, couple;
  beforeAll(async () => {
    a = await client.register('a1', { name: 'דנה' });
    b = await client.register('b1', { name: 'יואב' });
    couple = await client.pair(a, b);
    await client.createMemoryWithPhoto(a, a.spaceId, { title: 'רק של דנה' });
    await client.createMemory(b, b.spaceId, { title: 'רק של יואב' });
    const photoIds = [];
    for (let i = 0; i < 2; i += 1) photoIds.push((await client.uploadPhoto(b, couple.id)).id);
    const title = 'טיול: <b>צפון</b> / "דרום"?';
    await client.createMemory(b, couple.id, { title, text: 'שורה\nועוד <script>', place: 'גליל', photoIds });
    await client.createMemory(a, couple.id, { title }); // The same name on the same day
    const deleted = await client.createMemoryWithPhoto(a, couple.id, { title: 'נמחקה' });
    await client.ok(a.cookie, 'DELETE', `/spaces/${couple.id}/memories/${deleted.id}`);
    const event = { title: 'יום נישואין', type: 'anniversary', date: '2020-06-14', yearly: true };
    await client.ok(a.cookie, 'POST', `/spaces/${couple.id}/events`, event);
    await client.ok(b.cookie, 'POST', `/spaces/${couple.id}/ideas`, { category: 'dates', text: 'קרמיקה' });
    // The question of the day: both answered today; an older day only Yoav answered stays his
    await client.ok(a.cookie, 'PUT', `/spaces/${couple.id}/questions/today`, { text: 'התשובה של דנה' });
    await client.ok(b.cookie, 'PUT', `/spaces/${couple.id}/questions/today`, { text: 'התשובה של יואב' });
    await app.models.CoupleAnswer.create({
      spaceId: couple.id,
      userId: b.id,
      day: '2025-01-01',
      question: 3,
      text: 'רק יואב ענה',
    });
  });

  test('holds exactly what the journals list, with every photo whole', async () => {
    const { data, files, photos, headers } = await exportOf(a);
    expect(headers.get('content-disposition')).toMatch(/^attachment; filename=couple-journal-\d{4}-\d\d-\d\d\.zip$/);
    expect(headers.get('cache-control')).toContain('no-store');

    expect(data.journals.map((journal) => journal.type)).toEqual(['personal', 'couple']);
    for (const [i, spaceId] of [a.spaceId, couple.id].entries()) {
      const listed = await client.ok(a.cookie, 'GET', `/spaces/${spaceId}/memories`);
      const own = listed.filter((memory) => memory.spaceId === spaceId);
      expect(data.journals[i].memories.map((memory) => memory.title)).toEqual(own.map((memory) => memory.title));
      expect(data.journals[i].memories.map((memory) => memory.photos.length)).toEqual(own.map((m) => m.photos.length));
    }
    const { events, ideas, members, memories } = data.journals[1];
    expect(events).toMatchObject([{ title: 'יום נישואין', date: '2020-06-14', yearly: true, writtenBy: 'דנה' }]);
    expect(ideas).toEqual([{ category: 'dates', text: 'קרמיקה', writtenBy: 'יואב' }]);
    expect(members.sort()).toEqual(['דנה', 'יואב']);
    expect(data.journals[1].questions).toEqual([
      {
        day: expect.any(String),
        question: expect.any(String),
        answers: expect.arrayContaining([
          { text: 'התשובה של דנה', writtenBy: 'דנה' },
          { text: 'התשובה של יואב', writtenBy: 'יואב' },
        ]),
      },
    ]);
    // What only he answered is in his own copy, and not in hers
    expect(JSON.stringify(data)).not.toContain('רק יואב ענה');
    const his = (await exportOf(b)).data.journals[1].questions;
    expect(his).toHaveLength(2);
    expect(his[1]).toMatchObject({ day: '2025-01-01', answers: [{ text: 'רק יואב ענה', writtenBy: 'יואב' }] });

    const named = data.journals.flatMap((j) => j.memories.flatMap((m) => m.photos.map((p) => p.file)));
    expect(photos.sort()).toEqual(named.sort());
    expect(new Set(photos).size).toBe(3);
    expect((await sharp(files.get(photos[0])).metadata()).format).toBe('jpeg');
    expect(memories.find((memory) => memory.photos.length === 2).photos[0].file).toMatch(
      /^photos\/2025-05-01 טיול b צפון b דרום( \(2\))?\/01\.jpg$/,
    );
    expect(await client.ok(a.cookie, 'GET', '/users/me/export/summary')).toMatchObject({
      memories: 3,
      photos: 3,
      events: 1,
      ideas: 1,
    });
  });

  test("leaves out the partner's own journal and email, the trash, and every id", async () => {
    const { data, page } = await exportOf(a);
    for (const text of [page, JSON.stringify(data)]) {
      expect(text).toContain('רק של דנה');
      for (const secret of ['רק של יואב', 'נמחקה', b.email, b.id, couple.id]) expect(text).not.toContain(secret);
    }
    expect(data.account).toEqual({ name: 'דנה', email: a.email });
  });

  test('the page is safe to open: what was written stays text, and nothing comes from outside', async () => {
    const { page, photos } = await exportOf(b);
    expect(page).toContain('טיול: &lt;b&gt;צפון&lt;/b&gt; / &quot;דרום&quot;?');
    expect(page).toContain('ועוד &lt;script&gt;');
    expect(page).not.toMatch(/<script|https?:|src="(?!photos\/)/);
    const shown = [...page.matchAll(/src="([^"]+)"/g)].map((m) => decodeURIComponent(m[1]));
    expect(shown.sort()).toEqual(photos.sort());
  });

  test('a photo whose file is gone is counted and said, and the rest is there', async () => {
    const user = await client.register('lost', { name: 'מאיה' });
    const memory = await client.createMemoryWithPhoto(user, user.spaceId, { title: 'בים' });
    await fs.rm(`${app.config.uploads.dir}/${memory.photos[0].id}.jpg`);
    const { data, page, photos } = await exportOf(user);
    expect(data.missingPhotos).toBe(1);
    expect(photos).toEqual([]);
    expect(page).toContain('תמונה אחת רשומה ביומן אבל הקובץ שלה לא נמצא');
    expect(page).toContain('בים');
  });

  test('after disconnecting, the shared journal too for 30 days; then only the personal one', async () => {
    const [c, d] = [await client.register('c1'), await client.register('d1')];
    const ours = await client.pair(c, d);
    await client.createMemory(c, ours.id, { title: 'של שנינו' });
    await client.ok(d.cookie, 'DELETE', '/couple');
    const { data: within } = await exportOf(c);
    expect(within.journals.map((journal) => journal.type)).toEqual(['personal', 'couple']);
    expect(JSON.stringify(within)).toContain('של שנינו');

    await app.models.Space.update({ endedAt: new Date(Date.now() - 31 * 86_400_000) }, { where: { id: ours.id } });
    const { data } = await exportOf(c);
    expect(data.journals.map((journal) => journal.type)).toEqual(['personal']);
    expect(JSON.stringify(data)).not.toContain('של שנינו');
  });
});

test('only when signed in, one at a time, and again once it is done', async () => {
  expect((await fetch(`${app.baseUrl}/users/me/export`)).status).toBe(401);
  const user = await client.register(`e-${randomUUID().slice(0, 8)}`);
  const statuses = await Promise.all(
    [1, 2].map(() => download(user).then(async (r) => (await r.arrayBuffer(), r.status))),
  );
  expect(statuses.sort()).toEqual([200, 409]);
  expect((await download(user)).status).toBe(200);
});
