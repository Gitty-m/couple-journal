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

test("an earlier relationship's journal never goes before the partner of now without asking", async () => {
  const f = await client.register('restore-f', { name: 'נעמה' });
  const past = await client.register('restore-past', { name: 'אלון' });
  const now = await client.register('restore-now', { name: 'רועי' });
  const before = await client.pair(f, past);
  await client.ok(f.cookie, 'PATCH', '/couple', { relationshipStart: '2020-02-02' });
  await client.createMemory(past, before.id, { title: 'טיול עם אלון', date: '2024-01-01' });
  const answer = await fetch(`${app.baseUrl}/users/me/export`, { headers: { cookie: f.cookie } });
  const copy = Buffer.from(await answer.arrayBuffer());
  await client.ok(f.cookie, 'DELETE', '/couple');

  const titles = async (user, spaceId) =>
    (await client.ok(user.cookie, 'GET', `/spaces/${spaceId}/memories`)).map((m) => m.title);
  const restoreTo = (coupleInto) => {
    const form = new FormData();
    form.set('archive', new Blob([copy], { type: 'application/zip' }), 'copy.zip');
    return client.api(f.cookie, 'POST', `/users/me/restore?coupleInto=${coupleInto}`, form);
  };

  const today = await client.pair(f, now);
  const { data } = await restore(f, copy);
  expect(data).toMatchObject({ memories: 0, noCouple: false, waiting: [{ memories: 1 }] });
  expect(data.waiting[0].members.sort()).toEqual(['אלון', 'נעמה']);
  expect(await titles(now, today.id)).toEqual([]);

  // Into her own journal: only she sees it. The start of the other relationship stays out of this one
  expect((await restoreTo('personal')).data).toMatchObject({ memories: 1, waiting: [] });
  expect(await titles(f, f.spaceId)).toEqual(['טיול עם אלון']);
  expect(await titles(now, today.id)).toEqual([]);
  expect((await client.spaces(f)).find((s) => s.type === 'couple').relationshipStart).not.toBe('2020-02-02');
  expect((await restoreTo('anywhere')).status).toBe(400);
});

test('the day we got together comes back with our own journal, where there is none', async () => {
  const g = await client.register('restore-g', { name: 'שי' });
  const h = await client.register('restore-h', { name: 'טל' });
  const ours = await client.pair(g, h);
  await client.ok(g.cookie, 'PATCH', '/couple', { relationshipStart: '2021-05-05' });
  const answer = await fetch(`${app.baseUrl}/users/me/export`, { headers: { cookie: g.cookie } });
  const copy = Buffer.from(await answer.arrayBuffer());
  await client.ok(g.cookie, 'PATCH', '/couple', { relationshipStart: null });
  await restore(g, copy);
  const startOf = async () => (await client.spaces(h)).find((s) => s.id === ours.id).relationshipStart;
  expect(await startOf()).toBe('2021-05-05');
  await client.ok(g.cookie, 'PATCH', '/couple', { relationshipStart: '2021-06-06' });
  await restore(g, copy);
  expect(await startOf()).toBe('2021-06-06');
});

test('the hour of an event and the last day of a holiday come back with the copy, and its page says them', async () => {
  const f = await client.register('restore-hours');
  const trip = { title: 'אילת', type: 'trip', date: '2027-02-03', endDate: '2027-02-07', time: '18:00' };
  await client.ok(f.cookie, 'POST', `/spaces/${f.spaceId}/events`, trip);
  const res = await fetch(`${app.baseUrl}/users/me/export`, { headers: { cookie: f.cookie } });
  const copy = Buffer.from(await res.arrayBuffer());
  const g = await client.register('restore-hours-2');
  expect((await restore(g, copy)).data).toMatchObject({ events: 1 });
  expect(await client.ok(g.cookie, 'GET', `/spaces/${g.spaceId}/events`)).toMatchObject([trip]);

  const { exportPage } = await import('../src/services/dataExport.page.js');
  const journal = { type: 'personal', members: ['דנה'], memories: [], ideas: [], events: [trip] };
  const page = exportPage({ exportedAt: '2027-01-01T00:00:00Z', journals: [journal], missingPhotos: 0 });
  expect(page).toContain('3 בפברואר 2027 עד 7 בפברואר 2027 · 18:00');
});

test('of two with the same name on the same day, the one that is missing comes back, and not the other again', async () => {
  const h = await client.register('restore-two');
  const at = `/spaces/${h.spaceId}/events`;
  const add = (time) => client.ok(h.cookie, 'POST', at, { type: 'other', title: 'פגישה', date: '2027-02-03', time });
  await add('10:00');
  const evening = await add('17:00');
  const res = await fetch(`${app.baseUrl}/users/me/export`, { headers: { cookie: h.cookie } });
  const copy = Buffer.from(await res.arrayBuffer());
  await client.ok(h.cookie, 'DELETE', `${at}/${evening.id}`);
  expect((await restore(h, copy)).data).toMatchObject({ events: 1, alreadyThere: 1 });
  const hours = async () => (await client.ok(h.cookie, 'GET', at)).map((event) => event.time).sort();
  expect(await hours()).toEqual(['10:00', '17:00']);
  // One whose hour changed since is still the same one
  const [first] = await client.ok(h.cookie, 'GET', at);
  await client.edit(h, `${at}/${first.id}`, { time: '11:00' });
  expect((await restore(h, copy)).data).toMatchObject({ events: 0, alreadyThere: 2 });
});

test('what the copy does not know of a photo stays unknown, and what it knows comes back, each detail by itself', async () => {
  const e = await client.register('restore-places');
  const { fixture } = await import('./helpers/client.js');
  const jpg = await fixture('plain.jpg');
  const known = { takenAt: '2025-04-01T10:00:00.000Z', takenOn: '2025-04-01', latitude: 48.85, longitude: 2.29 };
  const photos = {
    'photos/no-place.jpg': { ...known, latitude: null, longitude: null },
    'photos/no-time.jpg': { ...known, takenAt: null, takenOn: null },
    'photos/ocean.jpg': { ...known, latitude: 0, longitude: 0 }, // From a copy made after a restore of before
    'photos/half.jpg': { ...known, longitude: 'east' },
  };
  const memories = Object.entries(photos).map(([file, meta], i) => ({
    ...{ title: file, date: `2025-04-0${i + 1}` },
    photos: [{ file, ...meta }],
  }));
  const data = JSON.stringify({ journals: [{ type: 'personal', memories, events: [], ideas: [] }] });
  const files = Object.fromEntries(Object.keys(photos).map((file) => [file, jpg]));
  const res = await restore(e, await zipOf({ 'data.json': data, ...files }));
  expect(res.data).toMatchObject({ memories: 4, photos: 4 });
  const { Photo } = await import('../src/models/index.js');
  const back = await client.ok(e.cookie, 'GET', `/spaces/${e.spaceId}/memories`);
  const placeOf = async (title) => {
    const { takenAt, latitude, longitude } = await Photo.findByPk(back.find((m) => m.title === title).photos[0].id);
    return [takenAt?.toISOString() ?? null, latitude, longitude];
  };
  expect(await placeOf('photos/no-place.jpg')).toEqual([known.takenAt, null, null]);
  expect(await placeOf('photos/no-time.jpg')).toEqual([null, 48.85, 2.29]);
  expect(await placeOf('photos/ocean.jpg')).toEqual([known.takenAt, null, null]);
  expect(await placeOf('photos/half.jpg')).toEqual([known.takenAt, null, null]);

  // Those that came back in the ocean before this was fixed are moved out of it by the update
  await Photo.update({ latitude: 0, longitude: 0 }, { where: { spaceId: e.spaceId } });
  const { migrator } = await import('../src/db/migrator.js');
  await migrator.down();
  await migrator.up();
  expect(await placeOf('photos/no-time.jpg')).toEqual([null, null, null]);
});
