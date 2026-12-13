import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const TEST_JWT_SECRET = 'test-secret-not-used-anywhere-else';

/**
 * Boots the real app on an empty database in a temporary directory, on a free port.
 * config/index.js reads the environment once, on import, so it is set first and src is imported after it:
 * test files must not import from src at the top. One app per test file (each file runs in its own process).
 * `env` overrides settings, e.g. a Google client id for a test that mocks google-auth-library.
 */
export async function startApp({ env = {} } = {}) {
  // No dot at the start of the name: res.sendFile refuses paths with hidden folders.
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'zugi-test-'));
  Object.assign(process.env, {
    NODE_ENV: 'test',
    // Points dotenv at a file that doesn't exist, so the developer's server/.env is never read.
    DOTENV_CONFIG_PATH: path.join(dir, 'no.env'),
    DOTENV_CONFIG_QUIET: 'true',
    JWT_SECRET: TEST_JWT_SECRET,
    JWT_EXPIRES_IN: '30d',
    DATABASE_URL: '',
    SQLITE_STORAGE: path.join(dir, 'test.sqlite'),
    UPLOADS_DIR: path.join(dir, 'uploads'),
    STORAGE_QUOTA_MB: '',
    MAP_TILES_DIR: path.join(dir, 'tiles'),
    BACKUP_DIR: path.join(dir, 'backups'),
    BACKUP_KEEP: '',
    // No test talks to the network.
    MAP_TILES: 'off',
    GEOCODING: 'off',
    ANTHROPIC_API_KEY: '',
    FEATURE_STORIES: '',
    FEATURE_TAGS: '',
    FEATURE_EXPLORE: '',
    GOOGLE_CLIENT_ID: '',
    CLIENT_DIST: '',
    ...env,
  });

  const { config } = await import('../../src/config/index.js');
  const models = await import('../../src/models/index.js');
  const { prepareDatabase } = await import('../../src/config/database.js');
  const { runMigrations } = await import('../../src/db/runMigrations.js');
  const { createApp } = await import('../../src/app.js');

  await prepareDatabase();
  await runMigrations();
  const server = await new Promise((resolve, reject) => {
    const listening = createApp().listen(0, '127.0.0.1', (err) => (err ? reject(err) : resolve(listening)));
  });

  return {
    baseUrl: `http://127.0.0.1:${server.address().port}/api`,
    dir,
    config,
    models,
    async close() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      // SQLite holds the file open, and Windows won't delete an open file.
      await models.sequelize.close();
      await fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}
