import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, PASSWORD } from './helpers/client.js';

// Choosing a new password on the computer the journal runs from, when the old one is forgotten.
let app, client, user, other;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  user = await client.register('forgetful');
  other = await client.register('partner');
});
afterAll(() => app.close());

/** Runs the script with these lines typed into it. */
const type = (...lines) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, ['scripts/set-password.js'], {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => resolve({ code, output }));
    child.stdin.end(lines.map((line) => `${line}\n`).join(''));
  });
const signIn = async ({ email }, password) =>
  (await client.api(null, 'POST', '/auth/login', { email, password })).status;
const isSignedIn = async ({ cookie }) => (await client.api(cookie, 'GET', '/spaces')).status === 200;

test('the new password works, the old one and the open sessions do not, and nobody else is touched', async () => {
  const { code, output } = await type(` ${user.email.toUpperCase()} `, 'brand-new-1', 'brand-new-1');
  expect(code).toBe(0);
  expect(output).toContain('Done.');
  expect(output).not.toContain('brand-new-1');

  expect(await signIn(user, 'brand-new-1')).toBe(200);
  expect(await signIn(user, PASSWORD)).toBe(401);
  expect(await isSignedIn(user)).toBe(false);
  expect(await signIn(other, PASSWORD)).toBe(200);
  expect(await isSignedIn(other)).toBe(true);
});

test('an account that only had Google gets a password, and keeps Google', async () => {
  const { User } = app.models;
  await User.update({ googleId: 'google-1', passwordHash: null }, { where: { id: other.id } });
  expect((await type(other.email, 'with-google-2', 'with-google-2')).code).toBe(0);
  expect(await signIn(other, 'with-google-2')).toBe(200);
  expect((await User.findByPk(other.id)).googleId).toBe('google-1');
});

test('asks again after a mistake, hints at the accounts without naming them, and changes nothing when stopped', async () => {
  const before = (await app.models.User.findByPk(user.id)).passwordHash;
  const { code, output } = await type(
    'nobody@example.com',
    user.email,
    'short',
    'סיסמה-בעברית',
    'one-thing',
    'another-thing',
  );
  expect(code).toBe(1);
  expect(output).toContain('fo***@example.com');
  expect(output).not.toContain(user.email);
  expect(output).toContain('It has 5 characters');
  expect(output).toContain('not English');
  expect(output).toContain('not the same');
  expect(output).toContain('Nothing was changed');
  expect((await app.models.User.findByPk(user.id)).passwordHash).toBe(before);
});
