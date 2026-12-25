import { afterAll, beforeAll, expect, test } from 'vitest';
import { deviceName } from '../src/utils/deviceName.js';
import { startApp } from './helpers/app.js';
import { PASSWORD, createClient } from './helpers/client.js';

// The account's signed-in devices: listed, and each one can be signed out from another (a lost phone).
let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

const PHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile Safari/604.1';
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/141.0 Safari/537.36';

/** Signs in the way a browser on that device would, and returns its cookie. */
async function signIn(email, userAgent, password = PASSWORD) {
  const res = await fetch(`${app.baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': userAgent },
    body: JSON.stringify({ email, password }),
  });
  expect(res.status).toBe(200);
  return res.headers.get('set-cookie').split(';')[0];
}

test('names a device from its browser, and never says more than that', () => {
  expect(deviceName(PHONE)).toBe('Safari, אייפון');
  expect(deviceName(PC)).toBe('Chrome, Windows');
  expect(deviceName('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0')).toBe('Firefox, לינוקס');
  expect(deviceName('Mozilla/5.0 (Windows NT 10.0) Chrome/141.0 Safari/537.36 Edg/141.0')).toBe('Edge, Windows');
  expect(deviceName('')).toBe('מכשיר לא מוכר');
  expect(deviceName(undefined)).toBe('מכשיר לא מוכר');
});

test('lists my devices, marks this one, and signs a lost phone out from the computer', async () => {
  const me = await client.register('sessions-a');
  const phone = await signIn(me.email, PHONE);
  const pc = await signIn(me.email, PC);

  const listed = await client.ok(pc, 'GET', '/auth/sessions');
  expect(listed).toHaveLength(3); // sign-up, phone, computer
  expect(listed.filter((s) => s.current)).toMatchObject([{ device: 'Chrome, Windows' }]);
  const lostPhone = listed.find((s) => s.device === 'Safari, אייפון');
  expect(Object.keys(lostPhone).sort()).toEqual(['createdAt', 'current', 'device', 'id', 'lastSeenAt']);

  expect((await client.api(pc, 'DELETE', `/auth/sessions/${lostPhone.id}`)).status).toBe(204);
  expect((await client.api(phone, 'GET', '/users/me')).status).toBe(401);
  expect((await client.api(pc, 'GET', '/users/me')).status).toBe(200);
  expect((await client.ok(pc, 'GET', '/auth/sessions')).map((s) => s.device)).not.toContain('Safari, אייפון');
  expect((await client.api(pc, 'DELETE', `/auth/sessions/${lostPhone.id}`)).status).toBe(404);
});

test("someone else's device can't be seen or signed out", async () => {
  const a = await client.register('sessions-b');
  const b = await client.register('sessions-c');
  const [bSession] = await client.ok(b.cookie, 'GET', '/auth/sessions');
  expect(JSON.stringify(await client.ok(a.cookie, 'GET', '/auth/sessions'))).not.toContain(bSession.id);
  expect((await client.api(a.cookie, 'DELETE', `/auth/sessions/${bSession.id}`)).status).toBe(404);
  expect((await client.api(b.cookie, 'GET', '/users/me')).status).toBe(200);
  expect((await client.api(null, 'GET', '/auth/sessions')).status).toBe(401);
  expect((await client.api(a.cookie, 'DELETE', '/auth/sessions/not-a-uuid')).status).toBe(404);
});

test('signing this device out from the list clears its cookie too', async () => {
  const me = await client.register('sessions-d');
  const [mine] = await client.ok(me.cookie, 'GET', '/auth/sessions');
  const res = await client.api(me.cookie, 'DELETE', `/auth/sessions/${mine.id}`);
  expect(res.status).toBe(204);
  expect(res.cookie).toMatch(/=$/);
  expect((await client.api(me.cookie, 'GET', '/users/me')).status).toBe(401);
});

test('signing out everywhere, or a new password, leaves only what is really signed in', async () => {
  const me = await client.register('sessions-e');
  await signIn(me.email, PHONE);
  expect((await client.api(me.cookie, 'POST', '/auth/logout-everywhere')).status).toBe(204);
  const again = await signIn(me.email, PC);
  expect(await client.ok(again, 'GET', '/auth/sessions')).toMatchObject([{ device: 'Chrome, Windows', current: true }]);

  await signIn(me.email, PHONE);
  const changed = await client.api(again, 'PUT', '/users/me/password', {
    currentPassword: PASSWORD,
    newPassword: 'a whole new pass phrase',
  });
  expect(changed.status).toBe(204);
  expect(await client.ok(changed.cookie, 'GET', '/auth/sessions')).toEqual([
    expect.objectContaining({ current: true }),
  ]);

  // Signing out removes this device from the list
  const other = await signIn(me.email, PHONE, 'a whole new pass phrase');
  await client.api(other, 'POST', '/auth/logout');
  expect(await client.ok(changed.cookie, 'GET', '/auth/sessions')).toHaveLength(1);
});
