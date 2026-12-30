import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Sequelize } from 'sequelize';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';
import { runScript, startServerProcess } from './helpers/process.js';

let app, client, backupService, runMigrations;
let noa, yoav, couple, memory;

beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  ({ backupService } = await import('../src/services/backup.service.js'));
  ({ runMigrations } = await import('../src/db/runMigrations.js'));

  noa = await client.register('noa', { name: 'נועה' });
  yoav = await client.register('yoav', { name: 'יואב' });
  couple = await client.pair(noa, yoav);
  memory = await client.createMemoryWithPhoto(noa, couple.id, { title: 'טיול בצפון' });
  await client.createMemory(yoav, yoav.spaceId, { title: 'רק שלי' });
});
afterAll(() => app.close());

const backups = async (dir = app.config.backup.dir) =>
  (await fs.readdir(dir).catch(() => [])).filter((name) => name !== 'before-migrations').sort();

async function withDatabase(storage, read) {
  const db = new Sequelize({ dialect: 'sqlite', storage, logging: false });
  try {
    return await read((sql) => db.query(sql, { type: 'SELECT' }));
  } finally {
    await db.close();
  }
}

/** { table: number of rows } for the whole database. */
async function rowCounts(query) {
  const tables = await query("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
  const counts = await Promise.all(tables.map(({ name }) => query(`SELECT COUNT(*) AS n FROM "${name}"`)));
  return Object.fromEntries(tables.map(({ name }, i) => [name, counts[i][0].n]));
}
const liveQuery = (sql) => app.models.sequelize.query(sql, { type: 'SELECT' });

/** { path inside `dir`: sha256 } of every file under it. */
async function checksums(dir) {
  const files = (await fs.readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile());
  const sums = await Promise.all(
    files.map(async (entry) => {
      const file = path.join(entry.parentPath, entry.name);
      return [
        path.relative(dir, file),
        createHash('sha256')
          .update(await fs.readFile(file))
          .digest('hex'),
      ];
    }),
  );
  return Object.fromEntries(sums);
}

/** Whether files can be linked in `dir` (some disks and sandboxes refuse: the backup then copies). */
async function canLink(dir) {
  const [from, to] = [path.join(dir, 'link-probe'), path.join(dir, 'link-probe-2')];
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(from, 'x');
  const linked = await fs.link(from, to).then(
    () => true,
    () => false,
  );
  await Promise.all([from, to].map((file) => fs.rm(file, { force: true })));
  return linked;
}

/** Makes the backup in `dir` look made long ago, as the one the next backup links its photos to. Returns its path. */
async function makeOlder(dir) {
  const old = path.join(path.dirname(dir), '2000-01-01T00-00-00-000Z');
  await fs.rm(old, { recursive: true, force: true });
  await fs.rename(dir, old);
  return old;
}

/** The one backup that `npm run backup` adds now. */
async function runBackup() {
  const before = await backups();
  const { stdout } = await runScript('scripts/backup.js');
  const added = (await backups()).filter((name) => !before.includes(name));
  expect(added).toHaveLength(1);
  return { dir: path.join(app.config.backup.dir, added[0]), stdout };
}

test('the database is in WAL mode, and transactions wait for each other too', async () => {
  expect(await liveQuery('PRAGMA journal_mode')).toEqual([{ journal_mode: 'wal' }]);
  const settings = await app.models.sequelize.transaction(async (transaction) => [
    await app.models.sequelize.query('PRAGMA busy_timeout', { type: 'SELECT', transaction }),
    await app.models.sequelize.query('PRAGMA synchronous', { type: 'SELECT', transaction }),
    await app.models.sequelize.query('PRAGMA foreign_keys', { type: 'SELECT', transaction }),
  ]);
  expect(settings).toEqual([[{ timeout: 5000 }], [{ synchronous: 1 }], [{ foreign_keys: 1 }]]);
});

test('a new database is not backed up before its first migrations', async () => {
  expect(await backups(path.join(app.config.backup.dir, 'before-migrations'))).toEqual([]);
});

test('a backup made while the server runs has every row and every photo', async () => {
  const { dir, stdout } = await runBackup();
  expect(stdout).toContain(dir);

  const counts = await withDatabase(path.join(dir, 'zugi.sqlite'), async (query) => {
    expect(await query('PRAGMA integrity_check')).toEqual([{ integrity_check: 'ok' }]);
    return rowCounts(query);
  });
  // Except the note of when this backup was made, written once it was.
  const { app_settings: _written, ...live } = await rowCounts(liveQuery);
  const { app_settings: _before, ...copied } = counts;
  expect(copied).toEqual(live);
  expect(counts).toMatchObject({ users: 2, memories: 2, photos: 1 });

  const files = (await fs.readdir(app.config.uploads.dir)).sort();
  expect(files).toHaveLength(2);
  expect((await fs.readdir(path.join(dir, 'uploads'))).sort()).toEqual(files);
});

test('a restored backup is a working journal, with the same people, memories and photos', async () => {
  const { dir } = await runBackup();
  const restored = path.join(app.dir, 'יומן משוחזר');
  await fs.mkdir(restored);
  await fs.copyFile(path.join(dir, 'zugi.sqlite'), path.join(restored, 'zugi.sqlite'));
  await fs.cp(path.join(dir, 'uploads'), path.join(restored, 'uploads'), { recursive: true });

  const server = await startServerProcess({
    SQLITE_STORAGE: path.join(restored, 'zugi.sqlite'),
    UPLOADS_DIR: path.join(restored, 'uploads'),
    BACKUP_DIR: path.join(restored, 'backups'),
  });
  try {
    const there = createClient(server.baseUrl);
    // Both are still signed in: the session is signed with the same secret.
    const list = `/spaces/${couple.id}/memories`;
    expect(await there.ok(yoav.cookie, 'GET', list)).toEqual(await client.ok(yoav.cookie, 'GET', list));

    // Every file, byte for byte
    expect(await checksums(path.join(restored, 'uploads'))).toEqual(await checksums(app.config.uploads.dir));
    const photo = `/spaces/${couple.id}/photos/${memory.photos[0].id}/file`;
    const [copy, original] = [await there.api(noa.cookie, 'GET', photo), await client.api(noa.cookie, 'GET', photo)];
    expect(copy.status).toBe(200);
    expect(copy.data.equals(original.data)).toBe(true);

    // It can be written to, and what is added there does not reach the original.
    await there.createMemory(noa, couple.id, { title: 'אחרי השחזור' });
    expect(await there.ok(noa.cookie, 'GET', list)).toHaveLength(2);
    expect(await client.ok(noa.cookie, 'GET', list)).toHaveLength(1);
  } finally {
    await server.stop();
  }
});

test('only the newest 7 backups are kept', async () => {
  const made = [];
  for (let i = 0; i < 9; i += 1) made.push(path.basename(await backupService.create()));
  expect(await backups()).toEqual(made.slice(-7));
});

test('a backup that fails says so, leaves nothing behind and deletes no older backup', async () => {
  const before = await backups();
  const missing = path.join(app.dir, 'no-such-journal.sqlite');
  await expect(runScript('scripts/backup.js', { SQLITE_STORAGE: missing })).rejects.toMatchObject({ code: 1 });
  expect(await backups()).toEqual(before);
  await expect(fs.stat(missing)).rejects.toMatchObject({ code: 'ENOENT' });
});

test('a full disk (as a FAT32 or exFAT drive gets) makes room by deleting the oldest backups, never the newest', async () => {
  const before = await backups();
  expect(before.length).toBeGreaterThan(3);
  const copyFile = fs.copyFile;
  // Full until only 3 backups are left
  const spy = vi.spyOn(fs, 'copyFile').mockImplementation(async (...args) => {
    const complete = (await backups()).filter((name) => !name.endsWith('.partial'));
    if (complete.length > 3) throw Object.assign(new Error('no space left on device'), { code: 'ENOSPC' });
    return copyFile(...args);
  });
  try {
    await fs.writeFile(path.join(app.config.uploads.dir, 'new-photo.jpg'), 'x'); // not linked: copied
    const made = path.basename(await backupService.create());
    expect(await backups()).toEqual([...before.slice(-3), made]);

    // Full whatever is deleted: the newest one stays, and the error says so
    spy.mockRejectedValue(Object.assign(new Error('no space left on device'), { code: 'ENOSPC' }));
    await fs.writeFile(path.join(app.config.uploads.dir, 'new-photo.jpg'), 'changed'); // copied again
    await expect(backupService.create()).rejects.toMatchObject({ code: 'ENOSPC' });
    expect(await backups()).toEqual([made]);
  } finally {
    spy.mockRestore();
    await fs.rm(path.join(app.config.uploads.dir, 'new-photo.jpg'));
  }
});

test('another database (DATABASE_URL) is refused with an explanation', async () => {
  const failure = await runScript('scripts/backup.js', { DATABASE_URL: 'sqlite::memory:' }).catch((err) => err);
  expect(failure.code).toBe(1);
  expect(failure.stderr).toContain('Only SQLite is supported');
});

// Last: it takes the shared database one migration back and forward again.
test('the database is copied aside before migrations change it', async () => {
  const dir = path.join(app.config.backup.dir, 'before-migrations');
  const counts = await rowCounts(liveQuery);

  const [reverted] = await runMigrations('down');
  const copies = await backups(dir);
  expect(copies).toHaveLength(1);
  // The copy is from before the change, and holds the database alone.
  expect(await fs.readdir(path.join(dir, copies[0]))).toEqual(['zugi.sqlite']);
  expect(await withDatabase(path.join(dir, copies[0], 'zugi.sqlite'), rowCounts)).toEqual(counts);

  expect((await runMigrations('up')).map((m) => m.name)).toEqual([reverted.name]);
  expect(await backups(dir)).toHaveLength(2);

  // Nothing is pending now, so starting the server again copies nothing.
  expect(await runMigrations('up')).toEqual([]);
  expect(await backups(dir)).toHaveLength(2);
});

test('the daily backup is made only when the newest is a day old, and links photos that are already backed up', async () => {
  const form = new FormData();
  form.set('kind', 'audio');
  form.set('file', new Blob([Buffer.concat([Buffer.from('ID3'), Buffer.alloc(200, 7)])]), 'x');
  await client.ok(noa.cookie, 'POST', `/spaces/${noa.spaceId}/media`, form);
  await fs.rm(app.config.backup.dir, { recursive: true, force: true });
  const first = await backupService.createIfDue();
  expect(first).not.toBeNull();
  expect(await backupService.createIfDue()).toBeNull();

  // A day later: the photo that was there is the same file on the backup's disk, not a second copy.
  const old = path.join(app.config.backup.dir, '2000-01-01T00-00-00-000Z');
  await fs.rename(first, old);
  const second = await backupService.createIfDue();
  expect(second).not.toBeNull();
  expect(await checksums(path.join(second, 'uploads'))).toEqual(await checksums(app.config.uploads.dir));
  // Only the linking itself needs a disk that links; what the backup holds is checked above everywhere
  if (await canLink(app.config.backup.dir)) {
    const [photo] = (await fs.readdir(path.join(second, 'uploads'))).filter((name) => name.endsWith('.jpg'));
    const [a, b] = await Promise.all([old, second].map((dir) => fs.stat(path.join(dir, 'uploads', photo))));
    expect(b.ino).toBe(a.ino);
    // And so is a recording: a video is the last thing to copy whole every day
    const [sound] = await fs.readdir(path.join(second, 'uploads', 'media'));
    const [c, d] = await Promise.all([old, second].map((dir) => fs.stat(path.join(dir, 'uploads', 'media', sound))));
    expect(d.ino).toBe(c.ino);
  }
  // The old one can go: the new backup still has every photo, whole.
  const kept = await checksums(path.join(second, 'uploads'));
  await fs.rm(old, { recursive: true });
  expect(await checksums(path.join(second, 'uploads'))).toEqual(kept);
});

test('settings say when the last backup was made, to anyone signed in', async () => {
  const status = await client.ok(noa.cookie, 'GET', '/backups/status');
  expect(status).toMatchObject({ supported: true, auto: true, sameDisk: true });
  expect(Date.now() - new Date(status.latestAt)).toBeLessThan(60_000);
  expect((await client.api(null, 'GET', '/backups/status')).status).toBe(401);
});

test('where the disk refuses to link a file, the backup copies it whole, with the same bytes', async () => {
  const link = vi.spyOn(fs, 'link').mockRejectedValue(Object.assign(new Error('not here'), { code: 'EPERM' }));
  try {
    const old = await makeOlder(await backupService.create());
    const second = await backupService.create();
    expect(link).toHaveBeenCalled();
    expect(await checksums(path.join(second, 'uploads'))).toEqual(await checksums(app.config.uploads.dir));
    const [photo] = (await fs.readdir(path.join(second, 'uploads'))).filter((name) => name.endsWith('.jpg'));
    const [a, b] = await Promise.all([old, second].map((dir) => fs.stat(path.join(dir, 'uploads', photo))));
    expect(b.ino).not.toBe(a.ino);
  } finally {
    link.mockRestore();
  }
});

test('a photo written again (as photos:reprocess does) is copied anew; the older backup keeps the photo as it was', async () => {
  const { photoStorage } = await import('../src/services/photoStorage.service.js');
  const id = memory.photos[0].id;
  const old = await makeOlder(await backupService.create());
  const before = await checksums(path.join(old, 'uploads'));

  // The same size, so only the time tells it changed: a new file, written now
  const full = await photoStorage.read(id, 'full');
  const thumb = await photoStorage.read(id, 'thumb');
  await photoStorage.save(id, { full: Buffer.from(full).reverse(), thumb });
  const second = await backupService.create();

  expect(await checksums(path.join(second, 'uploads'))).toEqual(await checksums(app.config.uploads.dir));
  expect(await checksums(path.join(old, 'uploads'))).toEqual(before);
  await photoStorage.save(id, { full, thumb });
});
