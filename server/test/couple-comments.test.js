import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// Comments inside the couple: on a private memory of the couple journal, the two of them talk, and nobody else sees it.
let app, client, a, b, couple, stranger, memory;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('cc-a', { name: 'נועה' });
  b = await client.register('cc-b', { name: 'יואב' });
  couple = await client.pair(a, b);
  stranger = await client.register('cc-c');
  memory = await client.createMemory(a, couple.id, { title: 'רק שלנו' });
});
afterAll(() => app.close());

test('the partner comments on a private memory of the couple journal, and both read it', async () => {
  expect(memory.visibility ?? 'private').toBe('private');
  const said = await client.api(b.cookie, 'POST', `/spaces/${couple.id}/comments`, {
    memoryId: memory.id,
    text: 'איזה ערב',
  });
  expect(said.status).toBe(201);
  await client.ok(a.cookie, 'POST', `/spaces/${couple.id}/comments`, {
    memoryId: memory.id,
    text: 'נכון',
    parentId: said.data.id,
  });
  const [thread] = await client.ok(a.cookie, 'GET', `/social/memories/${memory.id}/comments`);
  // Between the two of them, each comment says who of them wrote it
  expect(thread).toMatchObject({
    text: 'איזה ערב',
    writer: { name: 'יואב', isMe: false },
    replies: [{ text: 'נכון', writer: { name: 'נועה', isMe: true } }],
  });
});

test("to anyone else, a comment of the couple is the couple's, never one of them", async () => {
  const public_ = await client.createMemory(a, couple.id, { title: 'לכולם' });
  await client.ok(a.cookie, 'PATCH', `/spaces/${couple.id}/memories/${public_.id}/visibility`, { visibility: 'link' });
  await client.ok(b.cookie, 'POST', `/spaces/${couple.id}/comments`, { memoryId: public_.id, text: 'שלנו' });
  const seen = await client.ok(stranger.cookie, 'GET', `/social/memories/${public_.id}/comments`);
  expect(seen).toMatchObject([{ text: 'שלנו', writer: null }]);
});

test('nobody else reads or writes there', async () => {
  expect((await client.api(stranger.cookie, 'GET', `/social/memories/${memory.id}/comments`)).status).toBe(404);
  expect((await client.api(null, 'GET', `/social/memories/${memory.id}/comments`)).status).toBe(404);
  const theirs = await client.api(stranger.cookie, 'POST', `/spaces/${stranger.spaceId}/comments`, {
    memoryId: memory.id,
    text: 'שלום',
  });
  expect(theirs.status).toBe(404);
});

test('without names, each still tells "me" from the partner', async () => {
  const c = await client.register('cc-d');
  const d = await client.register('cc-e');
  const theirs = await client.pair(c, d);
  const memory2 = await client.createMemory(c, theirs.id, { title: 'בלי שמות' });
  await client.ok(d.cookie, 'POST', `/spaces/${theirs.id}/comments`, { memoryId: memory2.id, text: 'שלי' });
  const [comment] = await client.ok(c.cookie, 'GET', `/social/memories/${memory2.id}/comments`);
  expect(comment.writer).toEqual({ name: null, isMe: false });
});
