import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// A memory of another journal is "not found" on every route, before any other rule could hint that it exists.
let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

test("moving or purging another couple's memory is not found, never refused", async () => {
  const [a, b, c, d] = await Promise.all(['nij-a', 'nij-b', 'nij-c', 'nij-d'].map((n) => client.register(n)));
  const ours = await client.pair(a, b);
  const theirs = await client.pair(c, d);
  const memory = await client.createMemoryWithPhoto(b, ours.id, { title: 'שלנו' });
  const move = await client.api(c.cookie, 'POST', `/spaces/${theirs.id}/memories/${memory.id}/move`, {
    spaceId: c.spaceId,
  });
  expect(move.status).toBe(404);
  await client.ok(b.cookie, 'DELETE', `/spaces/${ours.id}/memories/${memory.id}`);
  expect((await client.api(c.cookie, 'DELETE', `/spaces/${theirs.id}/trash/memories/${memory.id}`)).status).toBe(404);
  // Its own journal still has it, in the trash
  expect((await client.api(a.cookie, 'POST', `/spaces/${ours.id}/memories/${memory.id}/restore`)).status).toBe(200);
});

test('a search with a control character is answered, not a server error', async () => {
  const a = await client.register('nij-e');
  for (const q of ['%00', '%01abc', '%25%5F']) {
    expect((await client.api(a.cookie, 'GET', `/social/profiles?q=${q}`)).status).toBe(200);
  }
});
