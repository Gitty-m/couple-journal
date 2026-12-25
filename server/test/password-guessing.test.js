import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, PASSWORD } from './helpers/client.js';

// Guessing one account's password is limited per account too, not only per address, without locking its owner out.
let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

const login = (email, password, cookie = null) => client.api(cookie, 'POST', '/auth/login', { email, password });
const deviceCookieOf = (result) =>
  result.headers
    .getSetCookie()
    .find((c) => c.startsWith('zugi_known='))
    ?.split(';')[0];

test('10 wrong passwords for an account stop the guessing for an hour, but not its owner on a known device', async () => {
  const owner = await client.register('guessed');
  const signedUp = await login(owner.email, PASSWORD);
  const device = deviceCookieOf(signedUp);
  expect(device).toBeTruthy();
  expect(signedUp.headers.getSetCookie().join()).toMatch(/zugi_known=[^;]+;.*Path=\/api;.*HttpOnly/);
  expect(signedUp.cookie).toMatch(/^zugi_token=/); // the auth cookie still comes first

  for (let i = 0; i < 10; i++) expect((await login(owner.email.toUpperCase(), `wrong-${i}`)).status).toBe(401);
  const stopped = await login(owner.email, PASSWORD);
  expect(stopped.status).toBe(429);
  expect(stopped.data.error.message).toContain('ממכשיר שכבר התחברתם ממנו');

  // The owner, on a browser that signed in before, isn't kept out
  expect((await login(owner.email, PASSWORD, device)).status).toBe(200);
  expect((await login(owner.email, 'still-wrong', device)).status).toBe(401);

  // Another account is a count of its own, and a mark for one account opens no other
  const other = await client.register('not-guessed');
  expect((await login(other.email, PASSWORD)).status).toBe(200);
  expect((await login(owner.email, PASSWORD, device.replace(/=./, '=x'))).status).toBe(429);
});

test('a new password may not be one of the most common ones, or one character over and over', async () => {
  for (const password of ['12345678', 'Password1', 'aaaaaaaa', 'שלום1234']) {
    const result = await client.api(null, 'POST', '/auth/register', { email: 'common@example.com', password });
    expect(result.status, password).toBe(400);
    expect(JSON.stringify(result.data)).toContain('סיסמה נפוצה מדי');
  }
  const user = await client.register('changes-to-common');
  const change = await client.api(user.cookie, 'PUT', '/users/me/password', {
    currentPassword: PASSWORD,
    newPassword: 'qwerty123',
  });
  expect(change.status).toBe(400);
});

test('a mark is worth nothing after a new password, except on the browser that set it', async () => {
  const client = createClient(app.baseUrl, { headers: { 'x-forwarded-for': '10.2.2.2' } });
  const login = (email, password, cookie = null) => client.api(cookie, 'POST', '/auth/login', { email, password });
  const owner = await client.register('ex-partner');
  const old = deviceCookieOf(await login(owner.email, PASSWORD));
  const change = await client.api(owner.cookie, 'PUT', '/users/me/password', {
    currentPassword: PASSWORD,
    newPassword: 'another-secret-9',
  });
  const own = deviceCookieOf(change);
  for (let i = 0; i < 10; i++) await login(owner.email, `wrong-${i}`);
  expect((await login(owner.email, 'another-secret-9', old)).status).toBe(429);
  expect((await login(owner.email, 'another-secret-9', own)).status).toBe(200);
});

test('sign-up answers about 10 taken emails an hour from one address, and goes on for new ones elsewhere', async () => {
  const taken = await createClient(app.baseUrl, { headers: { 'x-forwarded-for': '10.3.3.3' } }).register('taken');
  const from = (address, email) =>
    fetch(`${app.baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': address },
      body: JSON.stringify({ email, password: PASSWORD }),
    }).then((res) => res.status);
  const answers = [];
  for (let i = 0; i < 11; i++) answers.push(await from('10.1.1.1', taken.email));
  expect(answers).toEqual([...Array(10).fill(409), 429]);
  expect(await from('10.1.1.2', 'someone-new@example.com')).toBe(201);
});
