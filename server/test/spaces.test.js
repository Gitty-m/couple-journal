import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

let app, client, owner, stranger;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  owner = await client.register('owner', { name: 'דנה' });
  stranger = await client.register('stranger');
});
afterAll(() => app.close());

test('a space shows its members by id, name and picture only', async () => {
  const [space] = await client.spaces(owner);
  expect(space).toEqual({
    id: owner.spaceId,
    type: 'personal',
    relationshipStart: null,
    createdAt: expect.any(String),
    memberLeftAt: null,
    members: [{ id: owner.id, name: 'דנה', avatarUrl: null }],
  });
});

test("another user's space looks like it doesn't exist, on every route under it", async () => {
  const paths = [
    'events',
    'memories',
    'ideas',
    'profile',
    'feed',
    'follows',
    'stories',
    'notifications',
    'blocks',
    'privacy',
  ];
  for (const path of paths) {
    const result = await client.api(stranger.cookie, 'GET', `/spaces/${owner.spaceId}/${path}`);
    expect(result.status, path).toBe(404);
    expect(result.data.error.message, path).toBe('היומן הזה לא פתוח אצלך. אם הוא נותק עכשיו, צריך לרענן את הדף');
  }
});

test('an unknown or malformed space id is 404', async () => {
  for (const id of ['00000000-0000-4000-8000-000000000000', 'not-an-id']) {
    expect((await client.api(owner.cookie, 'GET', `/spaces/${id}/events`)).status).toBe(404);
  }
});

test('signed out is 401', async () => {
  expect((await client.api(null, 'GET', '/spaces')).status).toBe(401);
  expect((await client.api(null, 'GET', `/spaces/${owner.spaceId}/memories`)).status).toBe(401);
});
