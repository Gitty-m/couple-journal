import fs from 'node:fs';
import path from 'node:path';
import { Sequelize } from 'sequelize';
import sqlite3 from 'sqlite3';
import { createLimiter } from '../utils/concurrency.js';
import { config } from './index.js';

/** How long a connection waits for another one to finish writing before it gives up. */
const BUSY_TIMEOUT_MS = 5000;

/** Sequelize opens another connection for every transaction, and these settings belong to a connection, not to the file. */
class Database extends sqlite3.Database {
  constructor(...args) {
    super(...args);
    // One statement at a time. A write that waits for its turn holds one of Node's few threads, and several at once
    // would leave none for the transaction they all wait for.
    this.serialize();
    this.configure('busyTimeout', BUSY_TIMEOUT_MS);
    // Safe with WAL: a power cut can't damage the file.
    this.run('PRAGMA synchronous = NORMAL');
  }
}

/**
 * SQLite lets one transaction write at a time, so they take turns here, and each asks for its turn to write as it
 * begins (IMMEDIATE). Otherwise one that reads first and then writes fails when someone else wrote in between.
 * So inside a transaction, pass it to every query (a second one would wait for the first forever), and do nothing slow.
 */
function oneTransactionAtATime(sqlite) {
  const inTurn = createLimiter(1);
  const transaction = sqlite.transaction.bind(sqlite);
  sqlite.transaction = (...args) => {
    if (args[0]?.transaction) return transaction(...args); // A step inside one that already has its turn
    if (typeof args.at(-1) === 'function') return inTurn(() => transaction(...args));
    // Sequelize's own (findOrCreate): it gets the transaction now, and its turn ends when that is closed.
    return new Promise((resolve, reject) => {
      inTurn(async () => {
        const started = await transaction(...args);
        const ended = new Promise((done) => {
          const cleanup = started.cleanup.bind(started);
          started.cleanup = () => {
            cleanup();
            done();
          };
        });
        resolve(started);
        await ended;
      }).catch(reject);
    });
  };
  return sqlite;
}

function createSequelize() {
  const options = { logging: false, define: { underscored: true } };

  if (config.db.url) {
    return new Sequelize(config.db.url, options);
  }

  const storage = path.resolve(config.db.sqliteStorage);
  fs.mkdirSync(path.dirname(storage), { recursive: true });
  return oneTransactionAtATime(
    new Sequelize({
      dialect: 'sqlite',
      dialectModule: { ...sqlite3, Database },
      storage,
      transactionType: 'IMMEDIATE',
      ...options,
    }),
  );
}

export const sequelize = createSequelize();

/** Connects, and puts SQLite in WAL mode (kept in the file itself), so reading goes on while something is being written. */
export async function prepareDatabase() {
  await sequelize.authenticate();
  if (sequelize.getDialect() === 'sqlite') await sequelize.query('PRAGMA journal_mode = WAL');
}
