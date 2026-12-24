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
      await client.edit(a, path(a.spaceId, created.data.id), change);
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
      const edit = { ...change, revision: shared.revision };
      expect((await client.api(a.cookie, 'PATCH', path(a.spaceId, shared.id), edit)).status).toBe(404);
      expect((await client.api(b.cookie, 'PATCH', path(couple.id, shared.id), edit)).status).toBe(200);
    }
    // Without a trash, only its writer deletes it (partner-rules.test.js).
    const remover = name === 'ideas' ? a : b;
    expect((await client.api(remover.cookie, 'DELETE', path(couple.id, shared.id))).status).toBe(204);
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

  test("a shared item goes back to a personal journal only by whoever wrote it, never into the partner's", async () => {
    const shared = await client.ok(a.cookie, 'POST', path(couple.id), valid);
    const takeBack = (user) =>
      client.api(user.cookie, 'POST', `${path(couple.id, shared.id)}/move`, { spaceId: user.spaceId });
    expect((await takeBack(b)).status).toBe(404);
    expect(await ids(a, couple.id)).toContain(shared.id);
    expect(await ids(b, b.spaceId)).toContain(shared.id); // still there, through the couple space only

    expect((await takeBack(a)).status).toBe(200);
    expect(await ids(b, couple.id)).not.toContain(shared.id);
  });

  test('no one else reads, changes or deletes it, not even through their own space', async () => {
    const row = await client.ok(a.cookie, 'POST', path(a.spaceId), valid);
    const edit = { ...change, revision: row.revision };
    for (const other of [b, stranger]) {
      expect((await client.api(other.cookie, 'GET', path(a.spaceId))).status).toBe(404);
      for (const spaceId of [a.spaceId, other.spaceId]) {
        if (change) expect((await client.api(other.cookie, 'PATCH', path(spaceId, row.id), edit)).status).toBe(404);
        expect((await client.api(other.cookie, 'DELETE', path(spaceId, row.id))).status).toBe(404);
      }
    }
    expect(await ids(a, a.spaceId)).toContain(row.id);
  });
});

describe('reading one memory', () => {
  const read = (user, spaceId, id) => client.api(user.cookie, 'GET', `/spaces/${spaceId}/memories/${id}`);

  test('leads to its neighbors, in the order of the list and only of this journal', async () => {
    const [c, d] = [await client.register('reader-c'), await client.register('reader-d')];
    const ours = await client.pair(c, d);
    // Two on the same day: the one written last comes first, as in the list.
    await client.createMemory(c, c.spaceId, { title: 'שלי, ישנה', date: '2024-01-01' });
    await client.createMemory(c, ours.id, { title: 'שלנו', date: '2024-03-01' });
    await client.createMemory(c, c.spaceId, { title: 'שלי, באותו יום', date: '2024-03-01' });
    await client.createMemory(d, ours.id, { title: 'שלנו, חדשה', date: '2024-05-01' });

    for (const [user, spaceId, count] of [
      [c, c.spaceId, 4],
      [c, ours.id, 2],
      [d, d.spaceId, 2],
    ]) {
      const list = await client.ok(user.cookie, 'GET', `/spaces/${spaceId}/memories`);
      expect(list).toHaveLength(count);
      for (const [i, listed] of list.entries()) {
        const { status, data } = await read(user, spaceId, listed.id);
        expect(status).toBe(200);
        expect(data).toEqual({ ...listed, previousId: list[i - 1]?.id ?? null, nextId: list[i + 1]?.id ?? null });
      }
    }
  });

  test('memories imported at the same moment keep one order, whichever way they are asked for', async () => {
    const user = await client.register('reader-e');
    const photoIds = [];
    for (let i = 0; i < 4; i++) photoIds.push((await client.uploadPhoto(user, user.spaceId)).id);
    const moments = photoIds.map((id, i) => ({ title: `רגע ${i}`, date: '2025-05-01', photoIds: [id] }));
    await client.ok(user.cookie, 'POST', `/spaces/${user.spaceId}/photo-import`, { moments });

    const list = await client.ok(user.cookie, 'GET', `/spaces/${user.spaceId}/memories`);
    const walked = [];
    for (let id = list[0].id; id; id = (await read(user, user.spaceId, id)).data.nextId) walked.push(id);
    expect(walked).toEqual(list.map((m) => m.id));
  });

  test("is for the journal's members, and only where the journal lists it", async () => {
    const personal = await client.createMemory(a, a.spaceId);
    const shared = await client.createMemory(a, couple.id);
    expect((await read(b, b.spaceId, shared.id)).status).toBe(200);
    expect((await read(a, couple.id, personal.id)).status).toBe(404);
    for (const [user, spaceId, id] of [
      [b, a.spaceId, personal.id],
      [b, b.spaceId, personal.id],
      [b, couple.id, personal.id],
      [stranger, stranger.spaceId, shared.id],
      [stranger, couple.id, shared.id],
      [a, a.spaceId, 'not-an-id'],
    ]) {
      expect((await read(user, spaceId, id)).status).toBe(404);
    }
    expect((await client.api(null, 'GET', `/spaces/${couple.id}/memories/${shared.id}`)).status).toBe(401);
  });
});

test('ideas are listed by category', async () => {
  await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/ideas`, { category: 'dates', text: 'סרט' });
  await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/ideas`, { category: 'gifts', text: 'ספר' });
  const gifts = await client.ok(a.cookie, 'GET', `/spaces/${a.spaceId}/ideas?category=gifts`);
  expect(gifts.map((idea) => idea.text)).toEqual(['ספר']);
});

describe('yearly events by the Hebrew date', () => {
  const path = (id = '') => `/spaces/${a.spaceId}/events${id && `/${id}`}`;
  const create = (data) =>
    client.ok(a.cookie, 'POST', path(), { type: 'anniversary', title: 'חתונה', date: '2026-03-02', ...data });
  const change = (id, data) => client.edit(a, path(id), data);
  const regular = { calendar: 'gregorian', afterSunset: false };
  const hebrew = { yearly: true, calendar: 'hebrew', afterSunset: true };

  test('an event is a regular one unless it says otherwise', async () => {
    expect(await create({ yearly: true })).toMatchObject(regular);
    expect(await create(hebrew)).toMatchObject(hebrew);
    const { status } = await client.api(a.cookie, 'POST', path(), { title: 'א', type: 'other', calendar: 'lunar' });
    expect(status).toBe(400);
  });

  test("the Hebrew date is kept only for an event that returns by it, whatever else isn't sent", async () => {
    expect(await create({ ...hebrew, yearly: false })).toMatchObject({ yearly: false, ...regular });
    expect(await create({ ...hebrew, calendar: 'gregorian' })).toMatchObject({ yearly: true, ...regular });
    const { id } = await create(hebrew);
    expect(await change(id, { title: 'החתונה שלנו' })).toMatchObject({ title: 'החתונה שלנו', ...hebrew });
    expect(await change(id, { yearly: false })).toMatchObject({ yearly: false, ...regular });
  });

  test('the migration leaves every event from before as a regular one', async () => {
    const { sequelize } = app.models;
    const { up, down } = await import('../src/db/migrations/0015-event-calendar.js');
    const context = { queryInterface: sequelize.getQueryInterface(), Sequelize: (await import('sequelize')).Sequelize };
    const rows = async () => (await sequelize.query('SELECT * FROM events ORDER BY id'))[0];
    const schema = async () =>
      (await sequelize.query("SELECT name FROM sqlite_master WHERE tbl_name = 'events' ORDER BY name"))[0];
    const [before, names] = [await rows(), await schema()];
    expect(before.length).toBeGreaterThan(0);

    await down(context);
    const reverted = await rows();
    expect(reverted).toEqual(before.map(({ calendar: _c, after_sunset: _a, ...row }) => row));
    await up(context);
    expect(await rows()).toEqual(reverted.map((row) => ({ ...row, calendar: 'gregorian', after_sunset: 0 })));
    expect(await schema()).toEqual(names);
  });
});
