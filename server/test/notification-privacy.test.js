import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// A notification or a tag request keeps pointing at a memory. Once the memory is private, or in the trash, whoever
// isn't in its journal no longer learns its title or sees its cover there.
let app, client, a, b, friend, couple, memory;
const ok = (user, method, path, body) => client.ok(user.cookie, method, path, body);
const inCouple = (path) => `/spaces/${couple.id}${path}`;
const own = (user, path) => `/spaces/${user.spaceId}${path}`;

beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('np-a');
  b = await client.register('np-b');
  friend = await client.register('np-friend');
  couple = await client.pair(a, b);
  await ok(a, 'PATCH', inCouple('/profile'), { visibility: 'public' });
  const friendProfile = await ok(friend, 'PATCH', own(friend, '/profile'), { visibility: 'public' });
  memory = await client.createMemoryWithPhoto(a, couple.id, { title: 'סוד קטן' });
  await ok(a, 'PATCH', inCouple(`/memories/${memory.id}/visibility`), { visibility: 'public' });
  // The friend comments and the couple answers; the couple also tags the friend.
  const comment = await ok(friend, 'POST', own(friend, '/comments'), { memoryId: memory.id, text: 'יפה!' });
  await ok(a, 'POST', inCouple('/comments'), { memoryId: memory.id, text: 'תודה', parentId: comment.id });
  await ok(a, 'PUT', inCouple(`/memories/${memory.id}/tags`), { profileIds: [friendProfile.id] });
});
afterAll(() => app.close());

const whatTheFriendSees = async () => {
  const news = (await ok(friend, 'GET', own(friend, '/notifications'))).items.filter((n) => n.type === 'reply');
  const requests = await ok(friend, 'GET', own(friend, '/tags/requests'));
  return [...news.map((n) => n.memory), ...requests.map((r) => r.memory)];
};

test('while the memory is public, the friend sees what it is', async () => {
  const seen = await whatTheFriendSees();
  expect(seen).toHaveLength(2);
  for (const shown of seen) expect(shown).toMatchObject({ id: memory.id, title: 'סוד קטן' });
});

test('once it is private, the notification and the request stay, without its title or cover', async () => {
  await ok(a, 'PATCH', inCouple(`/memories/${memory.id}/visibility`), { visibility: 'private' });
  expect(await whatTheFriendSees()).toEqual([null, null]);
  // The couple still sees their own memory in their notifications.
  const theirs = (await ok(a, 'GET', inCouple('/notifications'))).items.filter((n) => n.memory);
  expect(theirs.length).toBeGreaterThan(0);
  for (const n of theirs) expect(n.memory.title).toBe('סוד קטן');
});
