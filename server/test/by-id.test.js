import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// many-users.test.js tries every list and every photo of every journal. This tries one item at a time, by its id, on
// every route that reads, changes, deletes, brings back or moves it: whoever isn't in its journal gets "not found"
// (404), the same as for an id that never was, through the item's own journal and through their own; a guest gets 401.
// Who is in which journal: Noa and Yoav are a couple, Dana and Eli another, Tal is alone.
let app, client, noa, yoav, dana, eli, tal, ours, theirs;
let items; // where each kind of item is, and its ids

const audio = () => Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypM4A '), Buffer.alloc(200, 7)]);

async function uploadVoice(user, spaceId) {
  const form = new FormData();
  form.set('kind', 'audio');
  form.set('file', new Blob([audio()]), 'x');
  return (await client.api(user.cookie, 'POST', `/spaces/${spaceId}/media`, form)).data;
}

/** One of each kind of item, in `spaceId`, written by `user`. */
async function fill(user, spaceId) {
  const voice = await uploadVoice(user, spaceId);
  const withPhoto = await client.createMemoryWithPhoto(user, spaceId, { title: 'עם תמונה' });
  const memory = await client.createMemory(user, spaceId, { title: 'שלנו בלבד', mediaIds: [voice.id] });
  const event = await client.ok(user.cookie, 'POST', `/spaces/${spaceId}/events`, {
    type: 'other',
    title: 'ערב שלנו',
    date: '2027-03-11',
  });
  const idea = await client.ok(user.cookie, 'POST', `/spaces/${spaceId}/ideas`, { category: 'dates', text: 'רעיון' });
  return { spaceId, memory: memory.id, photo: withPhoto.photos[0].id, media: voice.id, event: event.id, idea: idea.id };
}

beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  [noa, yoav, dana, eli, tal] = await Promise.all(
    ['byid-noa', 'byid-yoav', 'byid-dana', 'byid-eli', 'byid-tal'].map((n) => client.register(n)),
  );
  ours = await client.pair(noa, yoav);
  theirs = await client.pair(dana, eli);
  items = { personal: await fill(noa, noa.spaceId), shared: await fill(noa, ours.id) };
}, 60_000);
afterAll(() => app.close());

/** Every route of one item, as [method, path, body]. `via`: the journal in the address. */
function routesOf(item, via) {
  const s = `/spaces/${via}`;
  return [
    ['GET', `${s}/memories/${item.memory}`],
    ['GET', `${s}/memories/${item.memory}/versions`],
    ['PATCH', `${s}/memories/${item.memory}`, { title: 'נכתב מבחוץ', revision: 1 }],
    ['DELETE', `${s}/memories/${item.memory}`],
    ['POST', `${s}/memories/${item.memory}/restore`],
    ['POST', `${s}/memories/${item.memory}/move`, { spaceId: via }],
    ['GET', `${s}/photos/${item.photo}/file`],
    ['GET', `${s}/photos/${item.photo}/file?size=thumb`],
    ['GET', `${s}/photos/${item.photo}/place`],
    ['DELETE', `${s}/photos/${item.photo}`],
    ['POST', `${s}/photos/${item.photo}/restore`],
    ['GET', `${s}/media/${item.media}/file`],
    ['DELETE', `${s}/media/${item.media}`],
    ['POST', `${s}/media/${item.media}/restore`],
    ['PATCH', `${s}/events/${item.event}`, { title: 'נכתב מבחוץ', revision: 1 }],
    ['DELETE', `${s}/events/${item.event}`],
    ['POST', `${s}/events/${item.event}/restore`],
    ['POST', `${s}/events/${item.event}/move`, { spaceId: via }],
    ['DELETE', `${s}/ideas/${item.idea}`],
    ['POST', `${s}/ideas/${item.idea}/restore`],
    ['DELETE', `${s}/trash/memories/${item.memory}`],
    ['DELETE', `${s}/trash/events/${item.event}`],
    ['DELETE', `${s}/trash/ideas/${item.idea}`],
    ['DELETE', `${s}/trash/photos/${item.photo}`],
    ['DELETE', `${s}/trash/media/${item.media}`],
  ];
}

/** Each route that answered other than `status`, with what it answered. */
async function whereNot(status, cookie, routes) {
  const wrong = [];
  for (const [method, path, body] of routes) {
    const answer = await client.api(cookie, method, path, body);
    if (answer.status !== status) wrong.push(`${method} ${path} → ${answer.status}`);
  }
  return wrong;
}

/** The item is there as it was: nothing above changed, deleted or moved it. */
async function expectUntouched(item) {
  const memory = await client.ok(noa.cookie, 'GET', `/spaces/${item.spaceId}/memories/${item.memory}`);
  expect(memory).toMatchObject({ title: 'שלנו בלבד', spaceId: item.spaceId });
  expect(memory.media.map((m) => m.id)).toEqual([item.media]);
  const events = await client.ok(noa.cookie, 'GET', `/spaces/${item.spaceId}/events`);
  expect(JSON.stringify(events)).toContain('ערב שלנו');
  expect(JSON.stringify(events)).not.toContain('נכתב מבחוץ');
  const ideas = await client.ok(noa.cookie, 'GET', `/spaces/${item.spaceId}/ideas`);
  expect(JSON.stringify(ideas)).toContain(item.idea);
  expect((await client.api(noa.cookie, 'GET', `/spaces/${item.spaceId}/photos/${item.photo}/file`)).status).toBe(200);
}

test("the partner reaches nothing of the other's personal journal, by its address or their own", async () => {
  const item = items.personal;
  for (const via of [item.spaceId, yoav.spaceId, ours.id])
    expect(await whereNot(404, yoav.cookie, routesOf(item, via))).toEqual([]);
  await expectUntouched(item);
});

test('another couple and someone alone reach nothing of either journal', async () => {
  for (const [person, own] of [
    [dana, [dana.spaceId, theirs.id]],
    [tal, [tal.spaceId]],
  ])
    for (const item of [items.personal, items.shared])
      for (const via of [item.spaceId, ...own])
        expect(await whereNot(404, person.cookie, routesOf(item, via))).toEqual([]);
  await expectUntouched(items.personal);
  await expectUntouched(items.shared);
});

test('a guest, signed in nowhere, is asked to sign in on every one of them', async () => {
  for (const item of [items.personal, items.shared])
    expect(await whereNot(401, null, routesOf(item, item.spaceId))).toEqual([]);
});

test('an id that never was answers exactly like one of another journal', async () => {
  const none = '00000000-0000-4000-8000-000000000000';
  const ghost = { memory: none, photo: none, media: none, event: none, idea: none };
  expect(await whereNot(404, dana.cookie, routesOf(ghost, dana.spaceId))).toEqual([]);
});

test('the partner reaches the shared journal: what its members may do works for both', async () => {
  const item = items.shared;
  const got = await client.ok(yoav.cookie, 'GET', `/spaces/${ours.id}/memories/${item.memory}`);
  expect(got.title).toBe('שלנו בלבד');
  expect((await client.api(yoav.cookie, 'GET', `/spaces/${ours.id}/media/${item.media}/file`)).status).toBe(200);
  expect((await client.api(yoav.cookie, 'GET', `/spaces/${ours.id}/photos/${item.photo}/file?size=thumb`)).status).toBe(
    200,
  );
});
