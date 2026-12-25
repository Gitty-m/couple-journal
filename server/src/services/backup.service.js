import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sqlite3 from 'sqlite3';
import { config } from '../config/index.js';
import { AppSetting } from '../models/AppSetting.js';
import { PARTIAL_FILE } from './photoStorage.service.js';

/** What a backup's folder holds. Restoring is putting these two back (see README). */
export const BACKUP_DATABASE = 'zugi.sqlite';
export const BACKUP_UPLOADS = 'uploads';

/** Where backups go unless another drive was chosen in the app. Copies from before a migration always go here. */
const DEFAULT_ROOT = path.resolve(config.backup.dir);
const BEFORE_MIGRATIONS = path.join(DEFAULT_ROOT, 'before-migrations');
/** The folder made on a drive chosen in the app. */
export const BACKUP_FOLDER = 'יומן זוגי - גיבויים';
const CHOSEN = 'backup_dir';
/** When the last backup was made, wherever it went: also known while the drive it went to is unplugged. */
const LAST_AT = 'backup_last_at';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** A backup's folder is named by its time in UTC, so sorting by name is sorting by age. */
const BACKUP_NAME = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/;

const newName = () => new Date().toISOString().replace(/[:.]/g, '-');

/** A consistent copy of the database, also while the server is using it. Fails when there is no database to copy. */
async function copyDatabase(target) {
  const source = path.resolve(config.db.sqliteStorage);
  const db = await new Promise((resolve, reject) => {
    const opened = new sqlite3.Database(source, sqlite3.OPEN_READONLY, (err) => (err ? reject(err) : resolve(opened)));
  });
  try {
    await new Promise((resolve, reject) => {
      db.run('VACUUM INTO ?', target, (err) => (err ? reject(err) : resolve()));
    });
  } finally {
    await new Promise((resolve) => db.close(resolve));
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;
const statOrNull = (file) => fs.stat(file).catch(() => null);

/** When a backup folder (by its name) was made. */
const timeOf = (name) => new Date(name.replace(/T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/, 'T$1:$2:$3.$4Z'));

/** The newest complete backup's folder name in `root`, or null. */
async function newest(root) {
  const names = (await fs.readdir(root).catch(() => [])).filter((name) => BACKUP_NAME.test(name)).sort();
  return names.at(-1) ?? null;
}

/**
 * Copies the photos, and the recordings and videos in their folder. A file already in the previous backup, unchanged since, is linked to that copy instead of copied
 * again (a hard link: the same file on the backup's disk, which stays whole when the older backup is deleted), so a
 * daily backup takes room only for what is new.
 */
async function copyUploads(target, previous, source = path.resolve(config.uploads.dir)) {
  if (!(await statOrNull(source))?.isDirectory()) return;
  await fs.mkdir(target, { recursive: true });
  for (const name of await fs.readdir(source)) {
    if (name.endsWith(PARTIAL_FILE)) continue;
    const from = path.join(source, name);
    const stat = await fs.stat(from);
    if (stat.isDirectory()) {
      await copyUploads(path.join(target, name), previous && path.join(previous, name), from);
      continue;
    }
    const old = previous && (await statOrNull(path.join(previous, name)));
    // Its copy there was written after the photo last changed (copies get the time they were made).
    const same = old?.isFile() && old.size === stat.size && stat.mtimeMs <= old.mtimeMs;
    const linked =
      same &&
      (await fs.link(path.join(previous, name), path.join(target, name)).then(
        () => true,
        () => false,
      ));
    if (!linked) await fs.copyFile(from, path.join(target, name));
  }
}

async function removeOld(root) {
  const names = (await fs.readdir(root)).filter((name) => BACKUP_NAME.test(name)).sort();
  const old = names.slice(0, -config.backup.keep);
  await Promise.all(old.map((name) => fs.rm(path.join(root, name), { recursive: true, force: true })));
}

let queue = Promise.resolve();

/** One backup at a time: two at the same moment would share a folder name, and the disk. */
function createBackup(root, options) {
  const run = queue.then(() => makeBackup(root, options));
  queue = run.catch(() => {});
  return run;
}

/**
 * Makes one backup folder in `root` and returns its path. When the disk is full (as one that can't link files, FAT32 or
 * exFAT, gets after a while: there every backup copies all the photos again), the oldest backup goes to make room, and
 * it tries again; the newest complete backup is never deleted for this.
 */
async function makeBackup(root, options) {
  for (;;) {
    try {
      return await makeOneBackup(root, options);
    } catch (err) {
      if (err?.code !== 'ENOSPC' || !(await removeOldest(root))) throw err;
    }
  }
}

/** Deletes the oldest complete backup, unless it is the only one. True when one was deleted. */
async function removeOldest(root) {
  const names = (await fs.readdir(root).catch(() => [])).filter((name) => BACKUP_NAME.test(name)).sort();
  if (names.length < 2) return false;
  await fs.rm(path.join(root, names[0]), { recursive: true, force: true });
  return true;
}

/**
 * One try. The folder gets its final name only when it is complete, and older backups are deleted only then, so a
 * backup that failed never passes for a good one or replaces it.
 */
async function makeOneBackup(root, { uploads }) {
  const previous = uploads && (await newest(root));
  const target = path.join(root, newName());
  const partial = `${target}.partial`;
  await fs.mkdir(partial, { recursive: true });
  try {
    // The database first: a photo added meanwhile is then an extra file, never a missing one.
    await copyDatabase(path.join(partial, BACKUP_DATABASE));
    if (uploads)
      await copyUploads(path.join(partial, BACKUP_UPLOADS), previous && path.join(root, previous, BACKUP_UPLOADS));
    await fs.rename(partial, target);
  } catch (err) {
    await fs.rm(partial, { recursive: true, force: true });
    throw err;
  }
  await removeOld(root);
  return target;
}

/** The chosen folder, if one was chosen in the app (kept in the database, so it holds after a restart). */
async function chosenRoot() {
  // Asking a database that isn't there would make an empty one. One from before the setting existed (a backup run
  // before the update's migrations) has none.
  if (!(await statOrNull(path.resolve(config.db.sqliteStorage)))) return null;
  return (await AppSetting.findByPk(CHOSEN).catch(() => null))?.value ?? null;
}

/** Notes the time of a backup just made. A database from before the setting existed is left as it is. */
async function remember() {
  if (await statOrNull(path.resolve(config.db.sqliteStorage)))
    await AppSetting.upsert({ name: LAST_AT, value: new Date().toISOString() }).catch(() => {});
}

/** Where drives can be: each drive letter on Windows; elsewhere the folders disks are mounted in. */
async function driveCandidates() {
  if (config.backup.driveRoots.length) return config.backup.driveRoots;
  if (process.platform === 'win32') return [...LETTERS].map((letter) => `${letter}:\\`);
  const parents = ['/media', `/media/${process.env.USER ?? ''}`, '/mnt', '/Volumes', '/run/media'];
  const found = await Promise.all(
    parents.map(async (parent) => (await fs.readdir(parent).catch(() => [])).map((name) => path.join(parent, name))),
  );
  return found.flat();
}

/** Copies of the journal on disk. Only for SQLite: another database (DATABASE_URL) has its own tools. */
export const backupService = {
  isSupported: !config.db.url,

  /** Which disk a path is on. Tests put a stand-in here, since their folders all share one disk. */
  deviceOf: async (target) => (await fs.stat(target)).dev,

  /**
   * Where the daily backups go now: the chosen drive's folder, or the computer's own folder when none was chosen, or
   * while the chosen drive isn't connected (a backup there is better than none).
   */
  async root() {
    const chosen = await chosenRoot();
    return chosen && (await statOrNull(chosen))?.isDirectory() ? chosen : DEFAULT_ROOT;
  },

  /** The database and the photos. */
  async create() {
    const dir = await createBackup(await this.root(), { uploads: true });
    await remember();
    return dir;
  },

  /** A backup, when the newest one is older than a day (or there is none). Returns its folder, or null. */
  async createIfDue() {
    const latest = await newest(await this.root());
    if (latest && Date.now() - timeOf(latest) < DAY_MS) return null;
    return this.create();
  },

  /**
   * For the app's settings: when the newest backup was made (wherever it went), where they go, whether the chosen
   * drive is connected now, and whether the backups sit on the same disk as the journal (a disk that fails takes both).
   */
  async status() {
    const chosen = await chosenRoot();
    const root = await this.root();
    const found = [await newest(root), chosen && (await newest(chosen))].filter(Boolean).map(timeOf);
    const recorded = await AppSetting.findByPk(LAST_AT).catch(() => null);
    if (recorded) found.push(new Date(recorded.value));
    const latest = found.sort((a, b) => a - b).at(-1);
    const [backups, journal] = await Promise.all([statOrNull(root), statOrNull(path.resolve(config.db.sqliteStorage))]);
    return {
      supported: this.isSupported,
      auto: config.backup.auto,
      latestAt: latest?.toISOString() ?? null,
      dir: chosen ?? root,
      chosen: Boolean(chosen),
      // Unplugged: meanwhile they go to the computer's own folder.
      reachable: !chosen || root === chosen,
      sameDisk: Boolean(
        backups && journal && (await this.deviceOf(root)) === (await this.deviceOf(config.db.sqliteStorage)),
      ),
    };
  },

  /** Back to the computer's own folder. The backups on the drive stay there. */
  async forgetDrive() {
    await AppSetting.destroy({ where: { name: CHOSEN } });
  },

  /**
   * The drives of the computer the journal runs on, other than the journal's own, with their free room:
   * [{ path, freeBytes, totalBytes }]. A card reader with no card, or a drive that can't be read, isn't listed.
   */
  async drives() {
    const journal = await this.deviceOf(path.resolve(config.db.sqliteStorage));
    const found = await Promise.all(
      (await driveCandidates()).map(async (drive) => {
        try {
          if (!(await fs.stat(drive)).isDirectory() || (await this.deviceOf(drive)) === journal) return null;
          const { bavail, blocks, bsize } = await fs.statfs(drive);
          return { path: drive, freeBytes: bavail * bsize, totalBytes: blocks * bsize };
        } catch {
          return null;
        }
      }),
    );
    return found.filter(Boolean);
  },

  /**
   * Daily backups go to a folder on `drive` from now on: only one of the drives listed above. The folder is made and
   * written to first, and a backup is made there at once, so a drive that can't take one is found out now. Earlier
   * backups stay where they were. Returns the folder, or null for a drive that isn't listed.
   */
  async chooseDrive(drive) {
    if (!(await this.drives()).some((found) => found.path === drive)) return null;
    const root = path.join(drive, BACKUP_FOLDER);
    await fs.mkdir(root, { recursive: true });
    const probe = path.join(root, `.write-test-${randomUUID()}`);
    await fs.writeFile(probe, 'ok');
    await fs.rm(probe);
    await createBackup(root, { uploads: true });
    await remember();
    // Only once a backup is there: a drive that can't take one isn't chosen.
    await AppSetting.upsert({ name: CHOSEN, value: root });
    return root;
  },

  /** Only the database: migrations never touch the photos. */
  createBeforeMigration() {
    return createBackup(BEFORE_MIGRATIONS, { uploads: false });
  },
};
