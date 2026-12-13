import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, isoDay, PASSWORD } from './helpers/client.js';

let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

describe('sign-up', () => {
  test('takes email and password, signs in, and creates exactly one personal space', async () => {
    const { status, data, cookie, setCookie } = await client.api(null, 'POST', '/auth/register', {
      email: '  New@Example.com ',
      password: PASSWORD,
    });
    expect(status).toBe(201);
    expect(data.isNewUser).toBe(true);
    expect(data.user.email).toBe('new@example.com');
    expect(setCookie).toMatch(/^zugi_token=.+HttpOnly/);
    expect(setCookie).toContain('SameSite=Lax');

    const spaces = await client.ok(cookie, 'GET', '/spaces');
    expect(spaces.map((s) => s.type)).toEqual(['personal']);
  });

  test('a duplicate email is 409, whatever its case', async () => {
    await client.register('duplicate');
    const again = await client.api(null, 'POST', '/auth/register', {
      email: 'DUPLICATE@example.com',
      password: PASSWORD,
    });
    expect(again.status).toBe(409);
    expect(again.data.error.message).toContain('כבר רשום');
  });

  test('explains invalid input in Hebrew', async () => {
    const badEmail = await client.api(null, 'POST', '/auth/register', { email: 'nope', password: PASSWORD });
    expect(badEmail.status).toBe(400);
    expect(badEmail.data.error.message).toBe('אימייל לא תקין');

    const noPassword = await client.api(null, 'POST', '/auth/register', { email: 'a@example.com' });
    expect(noPassword.status).toBe(400);
    expect(noPassword.data.error.details.password).toEqual(['נא להזין סיסמה']);
  });
});

describe('login and logout', () => {
  test('the right password signs in; a wrong one and an unknown email get the same 401', async () => {
    const user = await client.register('login');
    const good = await client.api(null, 'POST', '/auth/login', { email: user.email, password: PASSWORD });
    expect(good.status).toBe(200);
    expect(good.data.isNewUser).toBe(false);
    expect((await client.api(good.cookie, 'GET', '/users/me')).status).toBe(200);

    const wrong = await client.api(null, 'POST', '/auth/login', { email: user.email, password: 'not-it' });
    const unknown = await client.api(null, 'POST', '/auth/login', { email: 'nobody@example.com', password: PASSWORD });
    for (const result of [wrong, unknown]) {
      expect(result.status).toBe(401);
      expect(result.data.error.message).toBe('אימייל או סיסמה שגויים');
      expect(result.cookie).toBeNull();
    }
  });

  test('no cookie or a forged one is 401', async () => {
    expect((await client.api(null, 'GET', '/users/me')).status).toBe(401);
    expect((await client.api('zugi_token=forged', 'GET', '/users/me')).status).toBe(401);
  });

  test('logout clears the cookie', async () => {
    const user = await client.register('logout');
    const result = await client.api(user.cookie, 'POST', '/auth/logout');
    expect(result.status).toBe(204);
    expect(result.setCookie).toMatch(/^zugi_token=;.*Expires=Thu, 01 Jan 1970/);
  });

  test('without a client id, Google sign-in is off', async () => {
    expect(await client.ok(null, 'GET', '/auth/config')).toEqual({ googleClientId: null, aiAvailable: false });
    const result = await client.api(null, 'POST', '/auth/google', { credential: 'x'.repeat(20) });
    expect(result.status).toBe(503);
  });
});

describe('the account', () => {
  test('responses never carry credentials', async () => {
    const result = await client.api(null, 'POST', '/auth/register', { email: 'safe@example.com', password: PASSWORD });
    const me = await client.ok(result.cookie, 'GET', '/users/me');
    for (const body of [JSON.stringify(result.data), JSON.stringify(me)]) {
      expect(body).not.toContain('passwordHash');
      expect(body).not.toContain('googleId');
    }
    expect(result.data.user.hasPassword).toBe(true);
  });

  test('updates its details, and rejects unknown fields and future dates', async () => {
    const user = await client.register('details');
    const updated = await client.api(user.cookie, 'PATCH', '/users/me', {
      name: ' דנה ',
      relationshipStart: '2020-02-29',
    });
    expect(updated.status).toBe(200);
    expect(JSON.stringify(updated.data)).toContain('"name":"דנה"');

    for (const body of [
      { email: 'other@example.com' },
      { relationshipStart: isoDay(2) },
      { relationshipStart: '2025-02-30' },
    ]) {
      expect((await client.api(user.cookie, 'PATCH', '/users/me', body)).status).toBe(400);
    }
  });
});
