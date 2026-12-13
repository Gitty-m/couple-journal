import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// Events, memories and ideas follow the same rules, so each is put through all of them.
const RESOURCES = [
  {
    name: 'events',
    valid: { type: 'trip', title: 'סוף שבוע בצפון', date: '2025-06-01', yearly: true, notes: 'לקחת מעילים' },
    change: { title: 'סוף שבוע בדרום' },
    invalid: [
      { type: 'nope', title: 'א', date: '2025-06-01' },
      { type: 'trip', title: ' ', date: '2025-06-01' },
      { type: 'trip', title: 'א', date: '2025-02-30' },
    ],
  },
  {
    name: 'memories',
    valid: { title: 'פיקניק', date: '2025-05-01', mood: '🌞', text: 'היה נהדר', place: 'הירקון' },
    change: { title: 'פיקניק בפארק' },
    invalid: [{ date: '2025-05-01' }, { title: 'א', date: 'אתמול' }],
  },
  {
    name: 'ideas',
    valid: { category: 'dates', text: 'ארוחת בוקר על החוף' },
    change: null, // ideas are only added and removed
    invalid: [
      { category: 'nope', text: 'א' },
      { category: 'dates', text: '' },
    ],
  },
];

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

describe.each(RESOURCES)('$name', ({ name, valid, change, invalid }) => {
  const path = (spaceId, id = '') => `/spaces/${spaceId}/${name}${id && `/${id}`}`;
  const ids = async (user, spaceId) => (await client.ok(user.cookie, 'GET', path(spaceId))).map((row) => row.id);

  test('create, list, update and delete', async () => {
    const created = await client.api(a.cookie, 'POST', path(a.spaceId), valid);
    expect(created.status).toBe(201);
    expect(created.data).toMatchObject({ ...valid, spaceId: a.spaceId, createdBy: a.id });
    expect(await ids(a, a.spaceId)).toContain(created.data.id);

    if (change) {
      await client.ok(a.cookie, 'PATCH', path(a.spaceId, created.data.id), change);
      const rows = await client.ok(a.cookie, 'GET', path(a.spaceId));
      // Fields that weren't sent keep their values (they don't go back to their defaults).
      expect(rows.find((row) => row.id === created.data.id)).toMatchObject({ ...valid, ...change });
    }

    expect((await client.api(a.cookie, 'DELETE', path(a.spaceId, created.data.id))).status).toBe(204);
    expect(await ids(a, a.spaceId)).not.toContain(created.data.id);
  });

  test('rejects invalid input', async () => {
    for (const body of invalid) {
      expect((await client.api(a.cookie, 'POST', path(a.spaceId), body)).status, JSON.stringify(body)).toBe(400);
    }
  });

  test("the sender can't choose whose it is", async () => {
    const body = { ...valid, spaceId: stranger.spaceId, createdBy: stranger.id };
    const row = await client.ok(a.cookie, 'POST', path(a.spaceId), body);
    expect(row).toMatchObject({ spaceId: a.spaceId, createdBy: a.id });
    expect(await ids(stranger, stranger.spaceId)).toEqual([]);
  });

  test("the couple journal lists only what's shared; each personal journal adds its own", async () => {
    const personal = await client.ok(a.cookie, 'POST', path(a.spaceId), valid);
    const shared = await client.ok(a.cookie, 'POST', path(couple.id), valid);

    expect(await ids(a, couple.id)).toContain(shared.id);
    expect(await ids(a, couple.id)).not.toContain(personal.id);
    expect(await ids(a, a.spaceId)).toEqual(expect.arrayContaining([personal.id, shared.id]));

    const seenByB = [...(await ids(b, b.spaceId)), ...(await ids(b, couple.id))];
    expect(seenByB).toContain(shared.id);
    expect(seenByB).not.toContain(personal.id);

    const listed = (await client.ok(a.cookie, 'GET', path(a.spaceId))).find((row) => row.id === shared.id);
    expect(listed.spaceId).toBe(couple.id);
  });

  test('a shared item is changed through its own space only, by either partner', async () => {
    const shared = await client.ok(a.cookie, 'POST', path(couple.id), valid);
    expect((await client.api(a.cookie, 'DELETE', path(a.spaceId, shared.id))).status).toBe(404);
    if (change) {
      expect((await client.api(a.cookie, 'PATCH', path(a.spaceId, shared.id), change)).status).toBe(404);
      expect((await client.api(b.cookie, 'PATCH', path(couple.id, shared.id), change)).status).toBe(200);
    }
    expect((await client.api(b.cookie, 'DELETE', path(couple.id, shared.id))).status).toBe(204);
  });

  test('sharing later moves it to the couple space, and never into a space one is not in', async () => {
    const row = await client.ok(a.cookie, 'POST', path(a.spaceId), valid);
    const move = (spaceId) => client.api(a.cookie, 'POST', `${path(a.spaceId, row.id)}/move`, { spaceId });

    expect((await move(stranger.spaceId)).status).toBe(404);
    expect((await move(b.spaceId)).status).toBe(404);
    expect(await ids(b, couple.id)).not.toContain(row.id);

    const moved = await move(couple.id);
    expect(moved.status).toBe(200);
    expect(moved.data.spaceId).toBe(couple.id);
    expect(await ids(b, couple.id)).toContain(row.id);
  });

  test('no one else reads, changes or deletes it, not even through their own space', async () => {
    const row = await client.ok(a.cookie, 'POST', path(a.spaceId), valid);
    for (const other of [b, stranger]) {
      expect((await client.api(other.cookie, 'GET', path(a.spaceId))).status).toBe(404);
      for (const spaceId of [a.spaceId, other.spaceId]) {
        if (change) expect((await client.api(other.cookie, 'PATCH', path(spaceId, row.id), change)).status).toBe(404);
        expect((await client.api(other.cookie, 'DELETE', path(spaceId, row.id))).status).toBe(404);
      }
    }
    expect(await ids(a, a.spaceId)).toContain(row.id);
  });
});

test('ideas are listed by category', async () => {
  await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/ideas`, { category: 'dates', text: 'סרט' });
  await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/ideas`, { category: 'gifts', text: 'ספר' });
  const gifts = await client.ok(a.cookie, 'GET', `/spaces/${a.spaceId}/ideas?category=gifts`);
  expect(gifts.map((idea) => idea.text)).toEqual(['ספר']);
});
