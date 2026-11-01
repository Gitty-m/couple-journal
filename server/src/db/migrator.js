import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Sequelize } from 'sequelize';
import { Umzug, SequelizeStorage } from 'umzug';
import { sequelize } from '../config/database.js';

const MIGRATIONS_GLOB = path
  .join(path.dirname(fileURLToPath(import.meta.url)), 'migrations', '*.js')
  .replaceAll('\\', '/');

/**
 * Runs the versioned migrations in db/migrations, in file-name order.
 * Applied migrations are recorded in the `migrations` table.
 * Each migration exports `up` and `down`, which receive { queryInterface, Sequelize }.
 */
export const migrator = new Umzug({
  migrations: {
    glob: MIGRATIONS_GLOB,
    resolve: ({ name, path: filePath }) => ({
      name,
      up: async ({ context }) => (await import(`file://${filePath}`)).up(context),
      down: async ({ context }) => (await import(`file://${filePath}`)).down(context),
    }),
  },
  context: { queryInterface: sequelize.getQueryInterface(), Sequelize },
  storage: new SequelizeStorage({ sequelize, tableName: 'migrations' }),
  logger: undefined,
});

// SQLite alters columns by rebuilding the table, and dropping the old table would fire
// ON DELETE CASCADE into every table that references it. Keep foreign keys off while migrating.
if (sequelize.getDialect() === 'sqlite') {
  migrator.on('beforeCommand', () => sequelize.query('PRAGMA foreign_keys = OFF'));
  migrator.on('afterCommand', () => sequelize.query('PRAGMA foreign_keys = ON'));
}
