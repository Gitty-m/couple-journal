import fs from 'node:fs/promises';
import { buffer } from 'node:stream/consumers';
import yauzl from 'yauzl';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, PASSWORD } from './helpers/client.js';
import { fakeBrowser } from './helpers/pushBrowser.js';

// Leaving, as the couple chose: whoever deletes their account loses their own journal; the shared one stays with the
// partner, photos and all, without the name of the one who left. After a disconnect both can download a copy of the
// shared journal for 30 days, and the other one is told who disconnected.
let app, client, photoStorage;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  ({ photoStorage } = await import('../src/services/photoStorage.service.js'));
});
afterAll(() => app.close());

/** data.json of the copy the user downloads. */
async function exportData(user) {
  const zip = await yauzl.fromBufferPromise((await client.api(user.cookie, 'GET', '/users/me/export')).data, {
    lazyEntries: true,
  });
  for await (const entry of zip.eachEntry())
    if (entry.fileName === 'data.json') return JSON.parse(await buffer(await zip.openReadStreamPromise(entry)));
  return null;
}

const exists = (file) =>
  fs.stat(file).then(
    () => true,
    () => false,
  );
const signIn = (user) => client.api(null, 'POST', '/auth/login', { email: user.email, password: PASSWORD });

async function couple(prefix) {
  const a = await client.register(`${prefix}-a`, { name: 'נועה' });
  const b = await client.register(`${prefix}-b`, { name: 'יואב' });
  const space = await client.pair(a, b);
  return { a, b, space };
}

test('the wrong password, or no password, deletes nothing', async () => {
  const user = await client.register('keep-me');
  for (const body of [{}, { password: 'not-it-123' }, { email: user.email }]) {
    const result = await client.api(user.cookie, 'DELETE', '/users/me', body);
    expect(result.status).toBe(400);
  }
  expect((await client.api(null, 'DELETE', '/users/me', { password: PASSWORD })).status).toBe(401);
  expect((await signIn(user)).status).toBe(200);
});

test("deleting: one's own journal goes; the shared one stays with the partner, whole, without the name", async () => {
  const { a, b, space } = await couple('leaver');
  const own = await client.createMemoryWithPhoto(a, a.spaceId, { title: 'רק שלי' });
  const shared = await client.createMemoryWithPhoto(a, space.id, { title: 'טיול משותף' });
  await client.ok(a.cookie, 'POST', `/spaces/${space.id}/events`, {
    type: 'other',
    title: 'יום השנה',
    date: '2027-05-01',
  });
  await client.ok(a.cookie, 'POST', '/push/subscriptions', fakeBrowser().subscription);

  const result = await client.api(a.cookie, 'DELETE', '/users/me', { password: PASSWORD });
  expect(result.status).toBe(204);
  expect(result.setCookie).toMatch(/^zugi_token=;/);

  // Gone: the account, its sessions, its own journal and its photos' files.
  expect((await signIn(a)).status).toBe(401);
  expect((await client.api(a.cookie, 'GET', '/users/me')).status).toBe(401);
  expect(await exists(photoStorage.pathFor(own.photos[0].id))).toBe(false);
  const left = (table) => app.models.sequelize.query(`SELECT COUNT(*) AS n FROM ${table}`, { type: 'SELECT' });
  expect(await app.models.Memory.count({ where: { spaceId: a.spaceId }, paranoid: false })).toBe(0);
  expect(await app.models.PushSubscription.count({ where: { userId: a.id } })).toBe(0);
  expect((await left('users'))[0].n).toBeGreaterThan(0);

  // Stays with the partner: the memory, its photo, the event; whoever wrote them isn't named.
  const memories = await client.ok(b.cookie, 'GET', `/spaces/${space.id}/memories`);
  const kept = memories.find((m) => m.id === shared.id);
  expect(kept).toMatchObject({ title: 'טיול משותף', createdBy: null });
  expect(kept.photos).toHaveLength(1);
  const photo = await client.api(b.cookie, 'GET', `/spaces/${space.id}/photos/${kept.photos[0].id}/file`);
  expect(photo.status).toBe(200);
  const events = await client.ok(b.cookie, 'GET', `/spaces/${space.id}/events`);
  expect(events.find((e) => e.title === 'יום השנה').createdBy).toBeNull();
  expect(JSON.stringify(await client.ok(b.cookie, 'GET', '/spaces'))).not.toContain('נועה');

  // And the partner is told.
  const coupleSpace = (await client.ok(b.cookie, 'GET', '/spaces')).find((s) => s.type === 'couple');
  expect(coupleSpace.memberLeftAt).not.toBeNull();
  expect(coupleSpace.members.map((m) => m.id)).toEqual([b.id]);

  // To pair with someone else, the partner first closes it, and is told so; then a copy stays for 30 days.
  const invite = await client.api(b.cookie, 'POST', '/couple/invite');
  expect(invite.status).toBe(409);
  expect(invite.data.error.message).toContain('סוגרים אותו קודם בהגדרות');
  await client.ok(b.cookie, 'DELETE', '/couple');
  expect((await client.ok(b.cookie, 'GET', '/couple/ended')).spaces).toHaveLength(1);
  expect((await client.api(b.cookie, 'POST', '/couple/invite')).status).toBe(201);
});

test('a partner who disconnected already is told when the other one deletes their account', async () => {
  const { a, b, space } = await couple('after-split');
  await client.ok(a.cookie, 'DELETE', '/couple');
  await client.ok(a.cookie, 'DELETE', '/users/me', { password: PASSWORD });
  const [ended] = (await client.ok(b.cookie, 'GET', '/couple/ended')).spaces;
  expect(ended).toMatchObject({ id: space.id, endedByMe: false, endedByName: null });
  expect(ended.memberLeftAt).not.toBeNull();
});

test('an account that signs in only with Google is deleted by typing its email', async () => {
  const user = await client.register('google-only');
  await app.models.User.update({ passwordHash: null }, { where: { id: user.id } });
  expect((await client.api(user.cookie, 'DELETE', '/users/me', { email: 'someone@else.com' })).status).toBe(400);
  expect(
    (await client.api(user.cookie, 'DELETE', '/users/me', { email: ` ${user.email.toUpperCase()} ` })).status,
  ).toBe(204);
  expect(await app.models.User.count({ where: { id: user.id } })).toBe(0);
});

test('a shared journal no one is left in goes with the last one', async () => {
  const { a, b, space } = await couple('both-leave');
  const shared = await client.createMemoryWithPhoto(b, space.id, { title: 'של שנינו' });
  await client.ok(a.cookie, 'DELETE', '/users/me', { password: PASSWORD });
  expect(await app.models.Space.count({ where: { id: space.id } })).toBe(1);
  await client.ok(b.cookie, 'DELETE', '/users/me', { password: PASSWORD });
  expect(await app.models.Space.count({ where: { id: space.id } })).toBe(0);
  expect(await exists(photoStorage.pathFor(shared.photos[0].id))).toBe(false);
});

test('after a disconnect: both are told who, and can download a copy for 30 days; nothing can be written', async () => {
  const { a, b, space } = await couple('split');
  await client.createMemory(a, space.id, { title: 'זיכרון משותף' });
  await client.ok(b.cookie, 'DELETE', '/couple');

  const [forA] = (await client.ok(a.cookie, 'GET', '/couple/ended')).spaces;
  expect(forA).toMatchObject({ id: space.id, endedByMe: false, endedByName: 'יואב' });
  expect(new Date(forA.copyUntil) - new Date(forA.endedAt)).toBe(30 * 24 * 60 * 60 * 1000);
  expect((await client.ok(b.cookie, 'GET', '/couple/ended')).spaces[0]).toMatchObject({
    endedByMe: true,
    endedByName: null,
  });

  // In the copy, not in the app: the shared journal can't be opened or written to.
  expect((await client.ok(a.cookie, 'GET', '/users/me/export/summary')).memories).toBe(1);
  const copy = await exportData(a);
  expect(copy.journals.flatMap((j) => j.memories.map((m) => m.title))).toContain('זיכרון משותף');
  expect((await client.api(a.cookie, 'GET', `/spaces/${space.id}/memories`)).status).toBe(404);
  expect(
    (await client.api(a.cookie, 'POST', `/spaces/${space.id}/ideas`, { category: 'dates', text: 'x' })).status,
  ).toBe(404);

  // A stranger sees none of it.
  const stranger = await client.register('split-stranger');
  expect((await client.ok(stranger.cookie, 'GET', '/couple/ended')).spaces).toEqual([]);

  // 31 days on: no longer listed, and not in the copy.
  await app.models.Space.update(
    { endedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) },
    { where: { id: space.id } },
  );
  expect((await client.ok(a.cookie, 'GET', '/couple/ended')).spaces).toEqual([]);
  expect((await client.ok(a.cookie, 'GET', '/users/me/export/summary')).memories).toBe(0);
});

test('an upload that ends after its account was deleted is told it no longer exists, not a server error', async () => {
  const { errorHandler } = await import('../src/middlewares/errorHandler.js');
  const { ForeignKeyConstraintError } = await import('sequelize');
  let answer;
  const res = { status: (status) => ({ json: (body) => (answer = { status, body }) }) };
  errorHandler(new ForeignKeyConstraintError({ message: 'FOREIGN KEY constraint failed' }), {}, res, () => {});
  expect(answer).toEqual({ status: 404, body: { error: { message: 'מה שזה שייך אליו כבר לא קיים' } } });
});
