import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { startApp, TEST_JWT_SECRET } from './helpers/app.js';
import { createClient, PASSWORD } from './helpers/client.js';

// Google itself is out of reach in tests: the credential is the payload Google would have vouched for, as JSON.
vi.mock('google-auth-library', () => ({
  OAuth2Client: class {
    async verifyIdToken({ idToken }) {
      return { getPayload: () => JSON.parse(idToken) };
    }
  },
}));

let app, client;
beforeAll(async () => {
  app = await startApp({ env: { GOOGLE_CLIENT_ID: 'test-client-id' } });
  client = createClient(app.baseUrl);
});
afterAll(() => app.close());

const google = (email, payload = {}) =>
  client.api(null, 'POST', '/auth/google', {
    credential: JSON.stringify({ sub: `google-${email}`, email, email_verified: true, ...payload }),
  });
const login = (email) => client.api(null, 'POST', '/auth/login', { email, password: PASSWORD });

describe('linking Google to an account that was opened with a password', () => {
  test('ends the old password and every session from before, and says so once', async () => {
    const before = await client.register('early');
    const otherDevice = await login(before.email);

    const linking = await google(before.email);
    expect(linking.status).toBe(200);
    expect(linking.data).toMatchObject({ isNewUser: false, linked: true });
    expect(linking.data.user).toMatchObject({ id: before.id, hasPassword: false, hasGoogle: true });

    expect((await login(before.email)).status).toBe(401);
    for (const cookie of [before.cookie, otherDevice.cookie]) {
      expect((await client.api(cookie, 'GET', '/users/me')).status).toBe(401);
      expect((await client.api(cookie, 'GET', `/spaces/${before.spaceId}/memories`)).status).toBe(401);
    }

    // The owner's new session works, and signing in again ends nothing.
    const again = await google(before.email);
    expect(again.data.linked).toBe(false);
    for (const cookie of [linking.cookie, again.cookie]) {
      expect((await client.api(cookie, 'GET', '/users/me')).status).toBe(200);
    }
  });

  test('an ended session is a stranger on the public pages too', async () => {
    const before = await client.register('public');
    const memory = await client.createMemory(before, before.spaceId);
    const path = `/social/memories/${memory.id}?as=${before.spaceId}`;
    expect((await client.api(before.cookie, 'GET', path)).status).toBe(200);

    const { cookie } = await google(before.email);
    expect((await client.api(before.cookie, 'GET', path)).status).toBe(404);
    expect((await client.api(cookie, 'GET', path)).status).toBe(200);
  });

  test('an invite code given out before can no longer be joined', async () => {
    const before = await client.register('inviter');
    const { code } = await client.ok(before.cookie, 'POST', '/couple/invite');
    await google(before.email);
    const stranger = await client.register('stranger');
    expect((await client.api(stranger.cookie, 'POST', '/couple/join', { code })).status).toBe(410);
  });

  test('keeps the content and the couple journal, and the owner can disconnect it', async () => {
    const [before, partner] = [await client.register('paired'), await client.register('partner', { name: 'יואב' })];
    const couple = await client.pair(before, partner);
    await client.createMemory(before, couple.id);

    const owner = { ...before, ...(await google(before.email)) };
    const shared = (await client.spaces(owner)).find((s) => s.type === 'couple');
    expect(shared.members.map((m) => m.name)).toContain('יואב');
    expect(await client.ok(owner.cookie, 'GET', `/spaces/${couple.id}/memories`)).toHaveLength(1);
    // Only the linked account's sessions end.
    expect((await client.api(partner.cookie, 'GET', '/users/me')).status).toBe(200);

    await client.ok(owner.cookie, 'DELETE', '/couple');
    expect((await client.api(partner.cookie, 'GET', `/spaces/${couple.id}/memories`)).status).toBe(404);
  });

  test('never happens for an email Google has not verified', async () => {
    const before = await client.register('unverified');
    expect((await google(before.email, { email_verified: false })).status).toBe(401);
    expect((await login(before.email)).status).toBe(200);
    expect((await client.api(before.cookie, 'GET', '/users/me')).status).toBe(200);
  });
});

test('an account opened with Google is new, not linked, and its email can not be signed up again', async () => {
  const opened = await google('google-first@example.com', { given_name: 'דנה' });
  expect(opened.status).toBe(201);
  expect(opened.data).toMatchObject({ isNewUser: true, linked: false, user: { name: 'דנה', hasPassword: false } });
  const signUp = await client.api(null, 'POST', '/auth/register', {
    email: 'google-first@example.com',
    password: PASSWORD,
  });
  expect(signUp.status).toBe(409);
});

test('sessions from before versions existed keep working, until the account is linked', async () => {
  const user = await client.register('veteran');
  const cookie = `zugi_token=${jwt.sign({ sub: user.id }, TEST_JWT_SECRET, { expiresIn: '30d' })}`;
  expect((await client.api(cookie, 'GET', '/users/me')).status).toBe(200);
  await google(user.email);
  expect((await client.api(cookie, 'GET', '/users/me')).status).toBe(401);
});

test('the session version is never sent to clients', async () => {
  const user = await client.register('quiet');
  expect(JSON.stringify(await client.ok(user.cookie, 'GET', '/users/me'))).not.toContain('tokenVersion');
});
