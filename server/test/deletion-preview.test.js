import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, PASSWORD } from './helpers/client.js';

// The question before deleting an account says what stays with the other one. The server answers it by the same rule
// deleting follows (accountDeletion.service.js), so the two can't drift apart. A file of its own: sign-ins and
// deletions count against one limit (authLimiter), and leaving.test.js uses most of it.
let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

test('before deleting, the server says how many shared journals stay with the other one, by the rule deleting follows', async () => {
  const stays = async (user) => client.ok(user.cookie, 'GET', '/users/me/deletion-preview');
  const alone = await client.register('preview-alone');
  expect(await stays(alone)).toEqual({ withPartner: 0, disconnected: 0 });

  const a = await client.register('preview-a');
  const b = await client.register('preview-b');
  const space = await client.pair(a, b);
  expect(await stays(a)).toEqual({ withPartner: 1, disconnected: 0 });
  // Disconnected long ago (past the 30 days of the copy): it still stays with the other one, so it still counts.
  await client.ok(b.cookie, 'DELETE', '/couple');
  await app.models.Space.update(
    { endedAt: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000) },
    { where: { id: space.id } },
  );
  expect((await client.ok(a.cookie, 'GET', '/couple/ended')).spaces).toEqual([]);
  expect(await stays(a)).toEqual({ withPartner: 0, disconnected: 1 });

  // The other one left: nobody is left to keep it, and deleting takes it too.
  await client.ok(b.cookie, 'DELETE', '/users/me', { password: PASSWORD });
  expect(await stays(a)).toEqual({ withPartner: 0, disconnected: 0 });

  const answer = await client.api(alone.cookie, 'GET', '/users/me/deletion-preview');
  expect(answer.headers.get('cache-control')).toContain('no-store');
  expect((await client.api(null, 'GET', '/users/me/deletion-preview')).status).toBe(401);
});

test('the name of the shared journal loses the name of whoever deleted their account, unless the couple wrote it', async () => {
  const dana = await client.register('name-dana', { name: 'דנה' });
  const yoni = await client.register('name-yoni', { name: 'יוני' });
  const space = await client.pair(dana, yoni);
  const profile = `/spaces/${space.id}/profile`;
  expect((await client.ok(dana.cookie, 'GET', profile)).displayName).toBe('דנה ויוני');
  await client.ok(dana.cookie, 'DELETE', '/users/me', { password: PASSWORD });
  expect((await client.ok(yoni.cookie, 'GET', profile)).displayName).toBe('יוני ובן/בת הזוג');

  const tom = await client.register('name-tom', { name: 'תום' });
  const gal = await client.register('name-gal', { name: 'גל' });
  const theirs = await client.pair(tom, gal);
  await client.ok(tom.cookie, 'PATCH', `/spaces/${theirs.id}/profile`, { displayName: 'הבית שלנו' });
  await client.ok(tom.cookie, 'DELETE', '/users/me', { password: PASSWORD });
  expect((await client.ok(gal.cookie, 'GET', `/spaces/${theirs.id}/profile`)).displayName).toBe('הבית שלנו');
});
