import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// Choosing, in the app, another drive for the daily backups: only at the computer the journal runs on, only among its
// drives other than the journal's own, and only once a backup could be written there.
let app, client, backupService, drives, user;

beforeAll(async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'zugi-drives-'));
  drives = { other: path.join(base, 'E'), same: path.join(base, 'C'), missing: path.join(base, 'F') };
  await fs.mkdir(drives.other);
  await fs.mkdir(drives.same);
  app = await startApp({ env: { BACKUP_DRIVE_ROOTS: Object.values(drives).join(',') } });
  client = createClient(app.baseUrl);
  ({ backupService } = await import('../src/services/backup.service.js'));
  // In the tests every folder is on one disk: here drive "E" is another one.
  const real = backupService.deviceOf;
  backupService.deviceOf = async (target) => (path.resolve(target).startsWith(drives.other) ? -1 : real(target));
  user = await client.register('drive-chooser');
  await client.createMemoryWithPhoto(user, user.spaceId, { title: 'עם תמונה' });
});
afterAll(() => app.close());

const fromPhone = { 'X-Forwarded-For': '100.101.102.103', 'X-Forwarded-Host': 'home.example.ts.net' };

test("at the computer: its other drives are listed, with their free room; the journal's own drive is not", async () => {
  const status = await client.ok(user.cookie, 'GET', '/backups/status');
  expect(status).toMatchObject({ canChoose: true, chosen: false, sameDisk: false, reachable: true });
  const { drives: listed } = await client.ok(user.cookie, 'GET', '/backups/drives');
  expect(listed.map((d) => d.path)).toEqual([drives.other]);
  expect(listed[0].freeBytes).toBeGreaterThan(0);
});

test('from a phone, or signed out, the drives are neither listed nor chosen', async () => {
  const phone = createClient(app.baseUrl, { headers: fromPhone });
  // Only whether a backup was made, and when: where, and how that drive is, belong to whoever runs the computer.
  expect(Object.keys(await phone.ok(user.cookie, 'GET', '/backups/status')).sort()).toEqual([
    'canChoose',
    'latestAt',
    'supported',
  ]);
  expect((await phone.api(user.cookie, 'GET', '/backups/drives')).status).toBe(403);
  expect((await phone.api(user.cookie, 'PUT', '/backups/drive', { drive: drives.other })).status).toBe(403);
  expect((await client.api(null, 'GET', '/backups/drives')).status).toBe(401);
});

test('"this computer" is a connection from itself, to localhost, passed on by nothing', async () => {
  const { isOnThisComputer } = await import('../src/middlewares/onThisComputer.js');
  const req = (remoteAddress, headers) => ({ socket: { remoteAddress }, headers });
  expect(isOnThisComputer(req('127.0.0.1', { host: 'localhost:4000' }))).toBe(true);
  expect(isOnThisComputer(req('::1', { host: '127.0.0.1:4000' }))).toBe(true);
  // Tailscale serve, from a phone: the same connection, under the journal's own name.
  expect(isOnThisComputer(req('127.0.0.1', { host: 'home.example.ts.net' }))).toBe(false);
  expect(isOnThisComputer(req('127.0.0.1', { host: 'localhost:4000', 'x-forwarded-for': '100.64.0.2' }))).toBe(false);
  expect(isOnThisComputer(req('127.0.0.1', { host: 'localhost', 'tailscale-user-login': 'a@b.c' }))).toBe(false);
  expect(isOnThisComputer(req('192.168.1.20', { host: 'localhost:4000' }))).toBe(false);
});

test("only a listed drive can be chosen: not the journal's own, not any other folder", async () => {
  for (const drive of [drives.same, drives.missing, '/etc', app.dir]) {
    const result = await client.api(user.cookie, 'PUT', '/backups/drive', { drive });
    expect(result.status).toBe(400);
  }
  expect((await client.ok(user.cookie, 'GET', '/backups/status')).chosen).toBe(false);
});

test('choosing a drive makes a backup there at once, and the daily ones go there from now on', async () => {
  const status = await client.ok(user.cookie, 'PUT', '/backups/drive', { drive: drives.other });
  const folder = path.join(drives.other, 'יומן זוגי - גיבויים');
  expect(status).toMatchObject({ chosen: true, dir: folder, sameDisk: false, reachable: true });
  expect(status.latestAt).not.toBeNull();
  const [made] = await fs.readdir(folder);
  expect(await fs.readdir(path.join(folder, made))).toEqual(expect.arrayContaining(['zugi.sqlite', 'uploads']));
  expect(await backupService.root()).toBe(folder);

  // The drive unplugged: the settings say so, and meanwhile the backups go to the computer's own folder.
  await fs.rename(drives.other, `${drives.other}-unplugged`);
  try {
    const unplugged = await client.ok(user.cookie, 'GET', '/backups/status');
    expect(unplugged).toMatchObject({ reachable: false, chosen: true, dir: folder });
    // The last backup's time is still known, so the warning for a late one still comes.
    expect(new Date(unplugged.latestAt).getTime()).toBeGreaterThanOrEqual(new Date(status.latestAt).getTime() - 1000);
    expect(await backupService.root()).toBe(path.resolve(app.config.backup.dir));
  } finally {
    await fs.rename(`${drives.other}-unplugged`, drives.other);
  }
  expect(await backupService.root()).toBe(folder);
});

test("back to the computer's own folder, only at the computer; two choices at once both succeed", async () => {
  const phone = createClient(app.baseUrl, { headers: fromPhone });
  expect((await phone.api(user.cookie, 'DELETE', '/backups/drive')).status).toBe(403);
  expect((await client.ok(user.cookie, 'DELETE', '/backups/drive')).chosen).toBe(false);
  expect(await backupService.root()).toBe(path.resolve(app.config.backup.dir));

  const both = await Promise.all(
    [1, 2].map(() => client.api(user.cookie, 'PUT', '/backups/drive', { drive: drives.other })),
  );
  expect(both.map((r) => r.status)).toEqual([200, 200]);
});
