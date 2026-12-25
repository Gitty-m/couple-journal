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
  const thread = await client.ok(a.cookie, 'GET', `/social/memories/${memory.id}/comments`);
  expect(JSON.stringify(thread)).toContain('איזה ערב');
  expect(JSON.stringify(thread)).toContain('נכון');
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
