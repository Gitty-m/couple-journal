import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { PASSWORD, createClient } from './helpers/client.js';

// A recovery code: saved by the owner, it sets a new password once, without email.
let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

const NEW = 'a fresh pass phrase';
const recover = (body) => client.api(null, 'POST', '/auth/recover', body);

test('the saved code sets a new password once, ends the old sessions and signs in here', async () => {
  const me = await client.register('recover-a');
  expect((await client.ok(me.cookie, 'GET', '/users/me')).user.recoveryCodeAt).toBeNull();
  const made = await client.api(me.cookie, 'POST', '/users/me/recovery-code', { currentPassword: PASSWORD });
  expect(made.status).toBe(201);
  expect(made.headers.get('cache-control')).toBe('no-store');
  const { code } = made.data;
  expect(code).toMatch(/^([A-HJKMNP-Z2-9]{4}-){4}[A-HJKMNP-Z2-9]{4}$/);
  const { user: me1 } = await client.ok(me.cookie, 'GET', '/users/me');
  expect(me1.recoveryCodeAt).toBeTruthy();
  expect(JSON.stringify(me1)).not.toMatch(/recoveryCodeHash|[0-9a-f]{64}/);

  // Typed loosely: small letters, spaces instead of dashes
  const typed = code.toLowerCase().replaceAll('-', ' ');
  const res = await recover({ email: me.email, code: typed, newPassword: NEW });
  expect(res.status).toBe(200);
  expect(res.cookie).toBeTruthy();
  expect((await client.api(me.cookie, 'GET', '/users/me')).status).toBe(401); // the old session ended
  expect((await client.ok(res.cookie, 'GET', '/users/me')).user.recoveryCodeAt).toBeNull();
  const login = await client.api(null, 'POST', '/auth/login', { email: me.email, password: NEW });
  expect(login.status).toBe(200);

  // Used up
  expect((await recover({ email: me.email, code, newPassword: 'yet another phrase' })).status).toBe(401);
});

test('the same answer for a wrong code, no code, and no account', async () => {
  const me = await client.register('recover-b');
  const answers = [];
  answers.push(await recover({ email: me.email, code: 'AAAA-BBBB-CCCC-DDDD-EEEE', newPassword: NEW }));
  await client.ok(me.cookie, 'POST', '/users/me/recovery-code', { currentPassword: PASSWORD });
  answers.push(await recover({ email: me.email, code: 'AAAA-BBBB-CCCC-DDDD-EEEE', newPassword: NEW }));
  answers.push(await recover({ email: 'nobody-here@example.com', code: 'AAAA-BBBB-CCCC-DDDD-EEEE', newPassword: NEW }));
  for (const answer of answers) {
    expect(answer.status).toBe(401);
    expect(answer.data.error.message).toBe('האימייל או קוד השחזור לא נכונים');
  }
  expect((await client.api(me.cookie, 'GET', '/users/me')).status).toBe(200);
  // A weak new password is refused before the code is even looked at
  expect((await recover({ email: me.email, code: 'x', newPassword: '12345678' })).status).toBe(400);
});

test('a new code needs the current password and replaces the old one; it can be removed', async () => {
  const me = await client.register('recover-c');
  const path = '/users/me/recovery-code';
  expect((await client.api(me.cookie, 'POST', path, { currentPassword: 'wrong one' })).status).toBe(400);
  expect((await client.api(null, 'POST', path, { currentPassword: PASSWORD })).status).toBe(401);
  const { code: first } = await client.ok(me.cookie, 'POST', path, { currentPassword: PASSWORD });
  const { code: second } = await client.ok(me.cookie, 'POST', path, { currentPassword: PASSWORD });
  expect(second).not.toBe(first);
  expect((await recover({ email: me.email, code: first, newPassword: NEW })).status).toBe(401);

  expect((await client.api(me.cookie, 'DELETE', path)).status).toBe(204);
  expect((await recover({ email: me.email, code: second, newPassword: NEW })).status).toBe(401);
});

test('ten wrong codes an hour for one account, then it waits', async () => {
  const me = await client.register('recover-d');
  for (let i = 0; i < 10; i += 1)
    expect((await recover({ email: me.email, code: `WRONG-${i}`, newPassword: NEW })).status).toBe(401);
  expect((await recover({ email: me.email, code: 'WRONG-10', newPassword: NEW })).status).toBe(429);
});
