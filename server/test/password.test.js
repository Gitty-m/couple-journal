import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, PASSWORD } from './helpers/client.js';

// Changing the password from inside the app: it needs the current one, and every other device signs out.
let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

const change = (cookie, body) => client.api(cookie, 'PUT', '/users/me/password', body);
const login = (email, password) => client.api(null, 'POST', '/auth/login', { email, password });

test('a new password, with the current one: this device stays signed in, the others sign out', async () => {
  const user = await client.register('changer');
  const other = (await login(user.email, PASSWORD)).cookie;

  const result = await change(user.cookie, { currentPassword: PASSWORD, newPassword: 'a-new-secret-1' });
  expect(result.status).toBe(204);
  expect((await client.api(result.cookie, 'GET', '/users/me')).status).toBe(200);
  expect((await client.api(other, 'GET', '/users/me')).status).toBe(401);
  expect((await login(user.email, PASSWORD)).status).toBe(401);
  expect((await login(user.email, 'a-new-secret-1')).status).toBe(200);
});

test('a wrong current password changes nothing', async () => {
  const user = await client.register('wrong-current');
  const result = await change(user.cookie, { currentPassword: 'not-it-at-all', newPassword: 'a-new-secret-2' });
  expect(result.status).toBe(400);
  expect(result.data.error.message).toBe('הסיסמה הנוכחית לא נכונה');
  expect((await login(user.email, PASSWORD)).status).toBe(200);
  expect((await client.api(user.cookie, 'GET', '/users/me')).status).toBe(200);
});

test('the new password needs 8 characters and fits what is checked of it (72 bytes)', async () => {
  const user = await client.register('lengths');
  const short = await change(user.cookie, { currentPassword: PASSWORD, newPassword: '1234567' });
  expect(short.status).toBe(400);
  // Hebrew letters take two bytes each: 37 of them are past what a password can hold.
  const long = await change(user.cookie, { currentPassword: PASSWORD, newPassword: 'אבג'.repeat(12) + 'ד' });
  expect(long.status).toBe(400);
  expect(long.data.error.details.newPassword).toEqual(['הסיסמה ארוכה מדי']);
  expect(
    (await client.api(null, 'POST', '/auth/register', { email: 'x@example.com', password: 'a'.repeat(73) })).status,
  ).toBe(400);
});

test('an account that signs in only with Google sets its first password without a current one', async () => {
  const user = await client.register('google-only');
  await app.models.User.update({ passwordHash: null, googleId: 'g-77' }, { where: { id: user.id } });
  const result = await change(user.cookie, { newPassword: 'first-password-1' });
  expect(result.status).toBe(204);
  expect((await login(user.email, 'first-password-1')).status).toBe(200);
});

test('signed out, nothing changes', async () => {
  expect((await change(null, { currentPassword: PASSWORD, newPassword: 'whatever-123' })).status).toBe(401);
});

test('while passwords are checked, the server goes on with everything else', async () => {
  const { hashPassword, matchesHash } = await import('../src/utils/passwords.js');
  let turns = 0;
  let done = false;
  const count = () => {
    turns += 1;
    if (!done) setImmediate(count);
  };
  setImmediate(count);
  const [hash] = await Promise.all([hashPassword('one-secret'), hashPassword('another-secret')]);
  done = true;
  expect(turns).toBeGreaterThan(200); // On the server's own thread it would be a few
  expect(await matchesHash('one-secret', hash)).toBe(true);
  expect(await matchesHash('another-secret', hash)).toBe(false);
  await expect(matchesHash('one-secret', null)).rejects.toThrow();
});
