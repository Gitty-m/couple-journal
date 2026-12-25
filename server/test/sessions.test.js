import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, PASSWORD } from './helpers/client.js';

// Signing out ends that session for real, on the server: a copy of its cookie no longer opens anything.
let app, client;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

const me = (cookie) => client.api(cookie, 'GET', '/users/me');
const signIn = async (user) =>
  (await client.api(null, 'POST', '/auth/login', { email: user.email, password: PASSWORD })).cookie;

test('signing out ends this session only; the same person on another device stays signed in', async () => {
  const user = await client.register('two-devices');
  const phone = user.cookie;
  const computer = await signIn(user);

  const result = await client.api(phone, 'POST', '/auth/logout');
  expect(result.status).toBe(204);
  expect(result.setCookie).toMatch(/^zugi_token=;.*Expires=Thu, 01 Jan 1970/);
  expect((await me(phone)).status).toBe(401);
  expect((await me(computer)).status).toBe(200);
  // Signing in again on the phone is a new session.
  expect((await me(await signIn(user))).status).toBe(200);
});

test('"sign out everywhere" ends every session of the account, this one too', async () => {
  const user = await client.register('everywhere');
  const other = await signIn(user);
  const result = await client.api(user.cookie, 'POST', '/auth/logout-everywhere');
  expect(result.status).toBe(204);
  expect(result.setCookie).toMatch(/^zugi_token=;/);
  for (const cookie of [user.cookie, other]) expect((await me(cookie)).status).toBe(401);
  expect((await me(await signIn(user))).status).toBe(200);
  // It needs a session of its own.
  expect((await client.api(null, 'POST', '/auth/logout-everywhere')).status).toBe(401);
});

test('a session from before sessions had their own id ends on sign-out, with the rest of that account', async () => {
  const user = await client.register('old-token');
  const { tokenVersion } = await app.models.User.findByPk(user.id);
  const old = `zugi_token=${jwt.sign({ sub: user.id, v: tokenVersion }, app.config.jwt.secret, { expiresIn: '30d' })}`;
  expect((await me(old)).status).toBe(200);
  await client.api(old, 'POST', '/auth/logout');
  expect((await me(old)).status).toBe(401);
  expect((await me(user.cookie)).status).toBe(401);
});

test('only the signing algorithm the server uses is accepted', async () => {
  const user = await client.register('algorithm');
  const unsigned = jwt.sign({ sub: user.id, v: 0, jti: crypto.randomUUID() }, null, { algorithm: 'none' });
  expect((await me(`zugi_token=${unsigned}`)).status).toBe(401);
});

test('ended sessions are forgotten once their token would have expired anyway', async () => {
  const user = await client.register('cleanup');
  await client.api(user.cookie, 'POST', '/auth/logout');
  expect(await app.models.EndedSession.count()).toBeGreaterThan(0);
  await app.models.EndedSession.update({ expiresAt: new Date(Date.now() - 1000) }, { where: {} });
  const { sessionService } = await import('../src/services/session.service.js');
  await sessionService.removeExpired();
  expect(await app.models.EndedSession.count()).toBe(0);
});

test("a change sent from another site is refused, even with the user's cookie; reading and the app itself are not", async () => {
  const user = await client.register('cross-site');
  const send = (site, method = 'POST') =>
    fetch(`${app.baseUrl}/spaces/${user.spaceId}/ideas`, {
      method,
      headers: {
        cookie: user.cookie,
        'Content-Type': 'application/json',
        ...(site && { 'Sec-Fetch-Site': site }),
      },
      body: method === 'POST' ? JSON.stringify({ category: 'dates', text: 'מאתר אחר' }) : undefined,
    });
  for (const site of ['cross-site', 'same-site']) {
    const refused = await send(site);
    expect(refused.status).toBe(403);
    expect((await refused.json()).error.message).toBe('הבקשה הגיעה מאתר אחר');
  }
  expect((await send('cross-site', 'GET')).status).toBe(200);
  for (const site of ['same-origin', 'none', null]) expect((await send(site)).status).toBe(201);
  expect((await client.ok(user.cookie, 'GET', `/spaces/${user.spaceId}/ideas`)).length).toBe(3);
});

test('a session in use goes on; one left alone for a month ends; none goes on for more than a year', async () => {
  const user = await client.register('goes-on');
  const { jti, v } = jwt.decode(user.cookie.split('=')[1]);
  const secondsAgo = (days) => Math.floor(Date.now() / 1000) - days * 86_400;
  const madeOn = (days) =>
    `zugi_token=${jwt.sign({ sub: user.id, v, iat: secondsAgo(days) }, app.config.jwt.secret, { expiresIn: '30d', jwtid: jti })}`;
  expect((await me(user.cookie)).setCookie).toBeNull(); // Not every time

  const answer = await me(madeOn(29));
  expect(answer.status).toBe(200);
  expect(answer.setCookie).toMatch(/^zugi_token=.*Max-Age=2592000.*HttpOnly/);
  const next = jwt.decode(answer.cookie.split('=')[1]);
  expect(next).toMatchObject({ sub: user.id, jti }); // The same session, still one device in the list
  expect(next.exp - Date.now() / 1000).toBeGreaterThan(29.9 * 86_400);
  expect(await client.ok(answer.cookie, 'GET', '/auth/sessions')).toHaveLength(1);
  expect((await me(madeOn(31))).status).toBe(401);

  await app.models.sequelize.query('UPDATE open_sessions SET created_at = :at WHERE id = :id', {
    replacements: { at: new Date(Date.now() - 366 * 86_400_000).toISOString(), id: jti },
  });
  const late = await me(madeOn(29));
  expect([late.status, late.setCookie]).toEqual([200, null]);

  // Signed out, none of its tokens opens anything, the newer one too, and none is made again
  await client.api(madeOn(29), 'POST', '/auth/logout');
  for (const cookie of [answer.cookie, madeOn(29)])
    expect(await me(cookie)).toMatchObject({ status: 401, setCookie: null });
  const { expiresAt } = await app.models.EndedSession.findByPk(jti);
  expect(expiresAt - Date.now()).toBeGreaterThan(31 * 86_400_000);
});
