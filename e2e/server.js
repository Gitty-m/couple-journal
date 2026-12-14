// The server the browser tests run against: the real app and the built client, on an empty database in a temporary
// folder that is deleted afterwards. Never the developer's journal, and never port 4000. Started by playwright.config.js,
// and by update.spec.js for a server of its own, with the folder to work in (E2E_DIR) and the client to give (CLIENT_DIST).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PREFIX = 'zugi-e2e-';
// On Windows the server is killed without a chance to clean up, so the next one does. They share a port: none is running.
function newFolder() {
  for (const name of fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith(PREFIX)))
    fs.rmSync(path.join(os.tmpdir(), name), { recursive: true, force: true });
  return fs.mkdtempSync(path.join(os.tmpdir(), PREFIX));
}

const dir = process.env.E2E_DIR || newFolder();
Object.assign(process.env, {
  // Not "production": its cookies need https, and WebKit insists on that on localhost too.
  NODE_ENV: 'test',
  CLIENT_DIST: process.env.CLIENT_DIST || fileURLToPath(new URL('../client/dist', import.meta.url)),
  // Points dotenv at a file that doesn't exist, so server/.env is never read.
  DOTENV_CONFIG_PATH: path.join(dir, 'no.env'),
  DOTENV_CONFIG_QUIET: 'true',
  JWT_SECRET: 'e2e-secret-not-used-anywhere-else',
  JWT_EXPIRES_IN: '30d',
  DATABASE_URL: '',
  SQLITE_STORAGE: path.join(dir, 'e2e.sqlite'),
  UPLOADS_DIR: path.join(dir, 'uploads'),
  STORAGE_QUOTA_MB: '',
  BACKUP_DIR: path.join(dir, 'backups'),
  GEOCODING: 'off',
  ANTHROPIC_API_KEY: '',
  FEATURE_STORIES: '',
  FEATURE_TAGS: '',
  FEATURE_EXPLORE: '',
  GOOGLE_CLIENT_ID: '',
});

const { prepareDatabase, sequelize } = await import('../server/src/config/database.js');
const { runMigrations } = await import('../server/src/db/runMigrations.js');
const { createApp } = await import('../server/src/app.js');

await prepareDatabase();
await runMigrations();
const server = createApp().listen(Number(process.env.E2E_PORT), '127.0.0.1', () => console.log('✓ E2E server ready'));

async function stop() {
  server.closeAllConnections();
  await sequelize.close().catch(() => {});
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
