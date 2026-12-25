import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// The hour of an event, and the last day of one that goes on for days.
let app, client, user;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  user = await client.register('hours');
});
afterAll(() => app.close());

const at = (path = '') => `/spaces/${user.spaceId}/events${path}`;
const send = (fields) => client.api(user.cookie, 'POST', at(), { type: 'other', title: 'קניות', ...fields });
const create = async (fields) => (await send(fields)).data;

test('an event may have an hour, of any kind; without one it is the whole day', async () => {
  expect(await create({ date: '2027-02-03' })).toMatchObject({ time: null, endDate: null });
  expect(await create({ date: '2027-02-03', time: '18:00' })).toMatchObject({ time: '18:00' });
  expect(await create({ date: '2027-02-03', time: '07:05', yearly: true })).toMatchObject({ time: '07:05' });
  expect(await create({ date: '2027-02-03', time: '00:00', repeat: 'weekly' })).toMatchObject({ time: '00:00' });
  for (const time of ['24:00', '18:60', '8:00', '18:00:00', '', 18])
    expect((await send({ date: '2027-02-03', time })).status, String(time)).toBe(400);
});

test('a last day, only after the first and only for what happens once', async () => {
  expect(await create({ date: '2027-02-03', endDate: '2027-02-07' })).toMatchObject({ endDate: '2027-02-07' });
  expect(await create({ date: '2027-02-03', endDate: '2027-02-03' })).toMatchObject({ endDate: null });
  expect(await create({ date: '2027-02-03', endDate: '2027-02-07', yearly: true })).toMatchObject({ endDate: null });
  expect(await create({ date: '2027-02-03', endDate: '2027-02-07', repeat: 'weekly' })).toMatchObject({
    endDate: null,
  });
  const refused = await send({ date: '2027-02-03', endDate: '2027-02-02' });
  expect(refused.status).toBe(400);
  expect(refused.data.error.message).toBe('תאריך הסיום צריך להיות אחרי תאריך ההתחלה');
  expect((await send({ date: '2027-02-03', endDate: '2027-02-30' })).status).toBe(400);
});

test('an edit keeps what it does not say, and a holiday that only its first day moved goes on for as long', async () => {
  const trip = await create({ date: '2027-03-24', endDate: '2027-03-28', time: '06:00' });
  const edit = (fields) => client.edit(user, at(`/${trip.id}`), fields);
  expect(await edit({ title: 'אילת' })).toMatchObject({ time: '06:00', endDate: '2027-03-28' });
  // Over the night the clocks move
  expect(await edit({ date: '2027-03-25' })).toMatchObject({ date: '2027-03-25', endDate: '2027-03-29' });
  expect(await edit({ date: '2027-03-01', endDate: '2027-03-02' })).toMatchObject({ endDate: '2027-03-02' });
  expect(await edit({ time: null, endDate: null })).toMatchObject({ time: null, endDate: null });
  expect(await edit({ endDate: '2027-03-05' })).toMatchObject({ endDate: '2027-03-05' });
  expect(await edit({ yearly: true })).toMatchObject({ yearly: true, endDate: null });
});

test('the migration goes back and forth on a journal with events, and loses only its own columns', async () => {
  await create({ title: 'נשאר', date: '2027-05-01', time: '18:00', endDate: '2027-05-03' });
  const { sequelize } = app.models.Event;
  const { migrator } = await import('../src/db/migrator.js');
  await migrator.down({ to: '0040-event-hour-and-end.js' });
  const [columns] = await sequelize.query('PRAGMA table_info(events)');
  expect(columns.map(({ name }) => name)).not.toContain('time');
  const [indexes] = await sequelize.query('PRAGMA index_list(events)');
  expect(indexes.some(({ unique }) => unique)).toBe(true);
  await migrator.up();
  const events = await client.ok(user.cookie, 'GET', at());
  expect(events.find((event) => event.title === 'נשאר')).toMatchObject({
    ...{ date: '2027-05-01', time: null, endDate: null },
  });
});
