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

async function copyUploads(target) {
  const source = path.resolve(config.uploads.dir);
  const exists = await fs.stat(source).then(
    (s) => s.isDirectory(),
    () => false,
  );
  if (exists) await fs.cp(source, target, { recursive: true, filter: (file) => !file.endsWith(PARTIAL_FILE) });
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
  const target = path.join(root, newName());
  const partial = `${target}.partial`;
  await fs.mkdir(partial, { recursive: true });
  try {
    // The database first: a photo added meanwhile is then an extra file, never a missing one.
    await copyDatabase(path.join(partial, BACKUP_DATABASE));
    if (uploads) await copyUploads(path.join(partial, BACKUP_UPLOADS));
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

  /** The database and the photos. The map tiles are left out, since they can be fetched again. */
  create() {
    return createBackup(ROOT, { uploads: true });
  },

  /** Only the database: migrations never touch the photos. */
  createBeforeMigration() {
    return createBackup(BEFORE_MIGRATIONS, { uploads: false });
  },
};
