import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

test('disconnecting hides the space from both, keeps it, and gives it back when the same two reconnect', async () => {
  const [a, b, c] = [await client.register('a7'), await client.register('b7'), await client.register('c7')];
  const couple = await client.pair(a, b);
  const memory = await client.createMemory(a, couple.id);

  expect((await client.api(b.cookie, 'DELETE', '/couple')).status).toBe(204);
  for (const user of [a, b]) {
    expect((await client.spaces(user)).map((s) => s.type)).toEqual(['personal']);
    expect((await client.api(user.cookie, 'GET', `/spaces/${couple.id}/memories`)).status).toBe(404);
    expect(await client.ok(user.cookie, 'GET', `/spaces/${user.spaceId}/memories`)).toEqual([]);
  }
  expect((await client.api(a.cookie, 'DELETE', '/couple')).status).toBe(404);

  const withSomeoneNew = await client.pair(a, c);
  expect(withSomeoneNew.id).not.toBe(couple.id);
  expect(await client.ok(c.cookie, 'GET', `/spaces/${withSomeoneNew.id}/memories`)).toEqual([]);
  await client.ok(a.cookie, 'DELETE', '/couple');

  // The other one invites this time.
  const again = await client.pair(b, a);
  expect(again.id).toBe(couple.id);
  const memories = await client.ok(b.cookie, 'GET', `/spaces/${couple.id}/memories`);
  expect(memories.map((m) => m.id)).toEqual([memory.id]);
});
