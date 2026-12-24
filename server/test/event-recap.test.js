import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// "איך היה?": a memory written from an event is linked to it, and the question can be dismissed.
let app, client, a, b, stranger, couple;

const call = (user, method, path, body) => client.api(user?.cookie, method, path, body);
const ok = (user, method, path, body) => client.ok(user.cookie, method, path, body);
const inCouple = (path) => `/spaces/${couple.id}${path}`;
const own = (user, path) => `/spaces/${user.spaceId}${path}`;
const addEvent = (user, spaceId, data) =>
  ok(user, 'POST', `/spaces/${spaceId}/events`, { title: 'ארוחת ערב', type: 'date', date: '2026-12-12', ...data });
const eventOf = async (user, id, spaceId = couple.id) =>
  (await ok(user, 'GET', `/spaces/${spaceId}/events`)).find((event) => event.id === id);

beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('partner-a');
  b = await client.register('partner-b');
  stranger = await client.register('stranger');
  couple = await client.pair(a, b);
});
afterAll(() => app.close());

test('a memory keeps the event it tells about, from either of the two journals, and editing never changes it', async () => {
  const [shared, personal] = [await addEvent(b, couple.id), await addEvent(a, a.spaceId)];
  const memory = await client.createMemory(a, couple.id, { eventId: shared.id });
  expect(memory.eventId).toBe(shared.id);
  // One kept to oneself about something shared, and the other way round
  expect((await client.createMemory(a, a.spaceId, { eventId: shared.id })).eventId).toBe(shared.id);
  expect((await client.createMemory(a, couple.id, { eventId: personal.id })).eventId).toBe(personal.id);

  await client.edit(b, inCouple(`/memories/${memory.id}`), { title: 'ערב', eventId: personal.id });
  expect(await ok(b, 'GET', inCouple(`/memories/${memory.id}`))).toMatchObject({ title: 'ערב', eventId: shared.id });
  expect((await client.createMemory(a, couple.id)).eventId ?? null).toBe(null);
});

test("an event that isn't in the writer's journals is a 404, and nothing is created", async () => {
  const partners = await addEvent(b, b.spaceId); // The partner's own, not shared
  const strangers = await addEvent(stranger, stranger.spaceId);
  const before = await app.models.Memory.count();
  for (const eventId of [partners.id, strangers.id, '00000000-0000-4000-8000-000000000000']) {
    const memory = { title: 'פיקניק', date: '2026-12-12', eventId };
    const { status, data } = await call(a, 'POST', inCouple('/memories'), memory);
    expect([status, data.error.message]).toEqual([404, 'האירוע לא נמצא']);
  }
  expect((await call(a, 'POST', inCouple('/memories'), { title: 'א', date: '2026-12-12', eventId: 'x' })).status).toBe(
    400,
  );
  expect(await app.models.Memory.count()).toBe(before);
});

test('deleting the event leaves the memory: linked while it can be restored, and then on its own', async () => {
  const event = await addEvent(a, couple.id);
  const memory = await client.createMemory(a, couple.id, { eventId: event.id });
  const link = async () => (await ok(b, 'GET', inCouple(`/memories/${memory.id}`))).eventId;
  await ok(b, 'DELETE', inCouple(`/events/${event.id}`));
  expect(await link()).toBe(event.id);
  // A memory whose form was already open is still saved.
  expect((await client.createMemory(a, couple.id, { eventId: event.id })).eventId).toBe(event.id);
  await ok(a, 'DELETE', inCouple(`/trash/events/${event.id}`)); // its writer, early
  expect(await link()).toBe(null);
});

test('"not this time" is for both partners, and only they can say it', async () => {
  const event = await addEvent(a, couple.id);
  const path = `/events/${event.id}/dismiss-recap`;
  expect((await eventOf(b, event.id)).recapDismissedAt ?? null).toBe(null);
  expect((await call(null, 'POST', inCouple(path))).status).toBe(401);
  for (const way of [inCouple(path), own(stranger, path)]) expect((await call(stranger, 'POST', way)).status).toBe(404);
  expect((await eventOf(b, event.id)).recapDismissedAt ?? null).toBe(null);

  expect((await call(a, 'POST', inCouple(path))).status).toBe(204);
  const { recapDismissedAt } = await eventOf(b, event.id);
  expect(recapDismissedAt).toBeTruthy();
  expect((await call(b, 'POST', inCouple(path))).status).toBe(204); // Again: the same answer, and nothing changes
  expect((await eventOf(a, event.id, a.spaceId)).recapDismissedAt).toBe(recapDismissedAt);
});

test('the migration goes back and forth on a journal with content, and loses only its own columns', async () => {
  const { sequelize } = app.models;
  const { up, down } = await import('../src/db/migrations/0014-event-recap.js');
  const context = { queryInterface: sequelize.getQueryInterface(), Sequelize: (await import('sequelize')).Sequelize };
  const query = async (sql) => (await sequelize.query(sql))[0];
  const rows = async () => ({
    memories: await query('SELECT * FROM memories ORDER BY id'),
    events: await query('SELECT * FROM events ORDER BY id'),
  });
  const names = () =>
    query("SELECT name FROM sqlite_master WHERE tbl_name IN ('memories', 'events') AND sql IS NOT NULL ORDER BY name");
  const without = (list, column) => list.map(({ [column]: _, ...row }) => row);
  const [before, schema] = [await rows(), await names()];
  expect(before.memories.length).toBeGreaterThan(0);

  await down(context);
  const reverted = await rows();
  expect(reverted.memories).toEqual(without(before.memories, 'event_id'));
  expect(reverted.events).toEqual(without(before.events, 'recap_dismissed_at'));
  await up(context);
  expect(await names()).toEqual(schema);
  expect((await rows()).memories).toEqual(before.memories.map((row) => ({ ...row, event_id: null })));

  // And the link still lets go of an event that is deleted for good.
  const event = await addEvent(a, couple.id);
  const memory = await client.createMemory(a, couple.id, { eventId: event.id });
  await ok(a, 'DELETE', inCouple(`/events/${event.id}`));
  await ok(a, 'DELETE', inCouple(`/trash/events/${event.id}`));
  expect((await ok(a, 'GET', inCouple(`/memories/${memory.id}`))).eventId).toBe(null);
});
