import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// Events that return every week or every month, until a day or for good.
let app, client, user;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  user = await client.register('repeats');
});
afterAll(() => app.close());

const at = (path = '') => `/spaces/${user.spaceId}/events${path}`;
const create = (fields) => client.api(user.cookie, 'POST', at(), { type: 'other', title: 'פילאטיס', ...fields });

test('weekly or monthly, with or without an end; yearly keeps no weekly repeat', async () => {
  const weekly = await create({ date: '2027-01-05', repeat: 'weekly', repeatUntil: '2027-03-30' });
  expect(weekly.status).toBe(201);
  expect(weekly.data).toMatchObject({ repeat: 'weekly', repeatUntil: '2027-03-30', yearly: false });
  const monthly = await create({ date: '2027-01-31', repeat: 'monthly' });
  expect(monthly.data).toMatchObject({ repeat: 'monthly', repeatUntil: null });
  const yearly = await create({ date: '2027-01-05', yearly: true, repeat: 'weekly', repeatUntil: '2027-02-01' });
  expect(yearly.data).toMatchObject({ yearly: true, repeat: null, repeatUntil: null });

  // An end before the date, or an unknown repeat, is refused
  expect((await create({ date: '2027-01-05', repeat: 'weekly', repeatUntil: '2027-01-01' })).status).toBe(400);
  expect((await create({ date: '2027-01-05', repeat: 'daily' })).status).toBe(400);

  // Made yearly later, it stops repeating weekly
  const edited = await client.edit(user, at(`/${weekly.data.id}`), { yearly: true });
  expect(edited).toMatchObject({ yearly: true, repeat: null, repeatUntil: null });
});
