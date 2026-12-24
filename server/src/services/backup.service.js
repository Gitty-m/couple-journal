import fs from 'node:fs/promises';
import path from 'node:path';
import sqlite3 from 'sqlite3';
import { config } from '../config/index.js';
import { PARTIAL_FILE } from './photoStorage.service.js';

/** What a backup's folder holds. Restoring is putting these two back (see README). */
export const BACKUP_DATABASE = 'zugi.sqlite';
export const BACKUP_UPLOADS = 'uploads';

const ROOT = path.resolve(config.backup.dir);
const BEFORE_MIGRATIONS = path.join(ROOT, 'before-migrations');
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
 * Copies the photos. A photo already in the previous backup, unchanged since, is linked to that copy instead of copied
 * again (a hard link: the same file on the backup's disk, which stays whole when the older backup is deleted), so a
 * daily backup takes room only for what is new.
 */
async function copyUploads(target, previous) {
  const source = path.resolve(config.uploads.dir);
  if (!(await statOrNull(source))?.isDirectory()) return;
  await fs.mkdir(target, { recursive: true });
  for (const name of await fs.readdir(source)) {
    if (name.endsWith(PARTIAL_FILE)) continue;
    const from = path.join(source, name);
    const stat = await fs.stat(from);
    if (stat.isDirectory()) {
      await fs.cp(from, path.join(target, name), { recursive: true });
      continue;
    }
    const old = previous && (await statOrNull(path.join(previous, BACKUP_UPLOADS, name)));
    // Its copy there was written after the photo last changed (copies get the time they were made).
    const same = old?.isFile() && old.size === stat.size && stat.mtimeMs <= old.mtimeMs;
    const linked =
      same &&
      (await fs.link(path.join(previous, BACKUP_UPLOADS, name), path.join(target, name)).then(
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

/**
 * Makes one backup folder in `root` and returns its path. It gets its final name only when it is complete,
 * and older backups are deleted only then, so a backup that failed never passes for a good one or replaces it.
 */
async function createBackup(root, { uploads }) {
  const previous = uploads && (await newest(root));
  const target = path.join(root, newName());
  const partial = `${target}.partial`;
  await fs.mkdir(partial, { recursive: true });
  try {
    // The database first: a photo added meanwhile is then an extra file, never a missing one.
    await copyDatabase(path.join(partial, BACKUP_DATABASE));
    if (uploads) await copyUploads(path.join(partial, BACKUP_UPLOADS), previous && path.join(root, previous));
    await fs.rename(partial, target);
  } catch (err) {
    await fs.rm(partial, { recursive: true, force: true });
    throw err;
  }
  await removeOld(root);
  return target;
}

/** Copies of the journal on disk. Only for SQLite: another database (DATABASE_URL) has its own tools. */
export const backupService = {
  isSupported: !config.db.url,

  /** The database and the photos. */
  create() {
    return createBackup(ROOT, { uploads: true });
  },

  /** A backup, when the newest one is older than a day (or there is none). Returns its folder, or null. */
  async createIfDue() {
    const latest = await newest(ROOT);
    if (latest && Date.now() - timeOf(latest) < DAY_MS) return null;
    return this.create();
  },

  /**
   * For the app's settings: when the newest backup was made, and whether it sits on the same disk as the journal
   * (a disk that fails would take both).
   */
  async status() {
    const latest = await newest(ROOT);
    const [backups, journal] = await Promise.all([statOrNull(ROOT), statOrNull(path.resolve(config.db.sqliteStorage))]);
    return {
      supported: this.isSupported,
      auto: config.backup.auto,
      latestAt: latest ? timeOf(latest).toISOString() : null,
      sameDisk: Boolean(backups && journal && backups.dev === journal.dev),
    };
  },

  /** Only the database: migrations never touch the photos. */
  createBeforeMigration() {
    return createBackup(BEFORE_MIGRATIONS, { uploads: false });
  },
};
