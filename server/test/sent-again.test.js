import { afterAll, beforeAll, expect, test } from 'vitest';
import { randomUUID } from 'node:crypto';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// An event or an idea whose answer was lost is sent again: with the browser's own id (`clientKey`) it is the same one.
let app, client, a, b;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('again-a');
  b = await client.register('again-b');
});
afterAll(() => app.close());

const KINDS = {
  events: (title) => ({ type: 'other', title, date: '2027-01-05' }),
  ideas: (text) => ({ category: 'dates', text }),
};
const nameOf = (row) => row.title ?? row.text;

test.each(Object.keys(KINDS))('%s sent several times with one key are one, with the last words', async (kind) => {
  const at = `/spaces/${a.spaceId}/${kind}`;
  const clientKey = randomUUID();
  const send = (name, user = a, path = at) =>
    client.api(user.cookie, 'POST', path, { ...KINDS[kind](name), clientKey });
  const all = await Promise.all([1, 2, 3, 4, 5].map(() => send('ריקוד')));
  expect(all.map((r) => r.status)).toEqual(Array(5).fill(201));
  expect(new Set(all.map((r) => r.data.id)).size).toBe(1);
  await send('חוג ריקוד');
  const mine = await client.ok(a.cookie, 'GET', at);
  expect(mine.map(nameOf)).toEqual(['חוג ריקוד']);

  // The same key of someone else is theirs, and without a key each is one of its own
  const theirs = await send('שלי', b, `/spaces/${b.spaceId}/${kind}`);
  expect(theirs.status).toBe(201);
  expect(theirs.data.id).not.toBe(mine[0].id);
  for (let i = 0; i < 2; i++) await client.ok(a.cookie, 'POST', at, KINDS[kind]('בלי מפתח'));
  expect(await client.ok(a.cookie, 'GET', at)).toHaveLength(3);

  // Deleted meanwhile: it isn't brought back by a late copy
  await client.ok(a.cookie, 'DELETE', `${at}/${mine[0].id}`);
  expect((await send('חוג ריקוד')).status).toBe(404);
});

test('a year that is a slip of the finger is refused', async () => {
  const add = (date) => client.api(a.cookie, 'POST', `/spaces/${a.spaceId}/events`, { ...KINDS.events('x'), date });
  expect((await add('9999-12-31')).status).toBe(400);
  expect((await add('1948-05-14')).status).toBe(201);
});

test('the update can be undone and done again, and every event and idea stays', async () => {
  const { migrator } = await import('../src/db/migrator.js');
  const list = () =>
    Promise.all(Object.keys(KINDS).map((k) => client.ok(a.cookie, 'GET', `/spaces/${a.spaceId}/${k}`)));
  const before = await list();
  expect(before.every((rows) => rows.length)).toBe(true);
  await migrator.down({ to: '0038-client-keys.js' });
  await migrator.up();
  expect(await list()).toEqual(before);
  const clientKey = randomUUID();
  const send = () =>
    client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/ideas`, { ...KINDS.ideas('אחרי העדכון'), clientKey });
  expect((await send()).id).toBe((await send()).id);
});
