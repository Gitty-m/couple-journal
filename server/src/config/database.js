import fs from 'node:fs';
import path from 'node:path';
import { Sequelize } from 'sequelize';
import sqlite3 from 'sqlite3';
import { config } from './index.js';

/** How long a connection waits for another one to finish writing before it gives up. */
const BUSY_TIMEOUT_MS = 5000;

/** Sequelize opens another connection for every transaction, and these settings belong to a connection, not to the file. */
class Database extends sqlite3.Database {
  constructor(...args) {
    super(...args);
    this.configure('busyTimeout', BUSY_TIMEOUT_MS);
    // Safe with WAL: a power cut can't damage the file.
    this.run('PRAGMA synchronous = NORMAL');
  }
}

function createSequelize() {
  const options = { logging: false, define: { underscored: true } };

  if (config.db.url) {
    return new Sequelize(config.db.url, options);
  }

  const storage = path.resolve(config.db.sqliteStorage);
  fs.mkdirSync(path.dirname(storage), { recursive: true });
  return new Sequelize({ dialect: 'sqlite', dialectModule: { ...sqlite3, Database }, storage, ...options });
}

export const sequelize = createSequelize();

/** Connects, and puts SQLite in WAL mode (kept in the file itself), so reading goes on while something is being written. */
export async function prepareDatabase() {
  await sequelize.authenticate();
  if (sequelize.getDialect() === 'sqlite') await sequelize.query('PRAGMA journal_mode = WAL');
}
