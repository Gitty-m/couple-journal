import fs from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp, TEST_JWT_SECRET } from './helpers/app.js';

// The tests must never touch the developer's real journal, secrets or the network.
let app;
beforeAll(async () => {
  app = await startApp();
});
afterAll(() => app.close());

test('uses the test settings, never server/.env', () => {
  expect(app.config.env).toBe('test');
  expect(app.config.jwt.secret).toBe(TEST_JWT_SECRET);
});

test('keeps the database, photos and backups in the temporary folder', () => {
  expect(app.config.db.url).toBe('');
  const { db, uploads, backup } = app.config;
  for (const file of [db.sqliteStorage, uploads.dir, backup.dir]) {
    expect(path.dirname(file)).toBe(app.dir);
  }
  expect(app.models.sequelize.options.storage).toBe(path.join(app.dir, 'test.sqlite'));
});

test('contacts no outside service', () => {
  expect(app.config.geocoding.enabled).toBe(false);
  expect(app.config.ai.apiKey).toBe('');
  expect(app.config.google.clientId).toBe('');
});

test('a fresh database gets every migration', async () => {
  const files = await fs.readdir(new URL('../src/db/migrations/', import.meta.url));
  const [applied] = await app.models.sequelize.query('SELECT name FROM migrations ORDER BY name');
  expect(applied.map((m) => m.name)).toEqual(files.sort());
});

test('answers the health check; an unknown address is 404 in Hebrew', async () => {
  const health = await fetch(`${app.baseUrl}/health`);
  expect(await health.json()).toEqual({ status: 'ok' });
  const unknown = await fetch(`${app.baseUrl}/nothing-here`);
  expect(unknown.status).toBe(404);
  expect((await unknown.json()).error.message).toBe('הכתובת המבוקשת לא קיימת');
});

test('odd requests get a plain answer, never a server error: a body over the limit is 413, an odd handle 404', async () => {
  const big = await fetch(`${app.baseUrl}/problems`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'x'.repeat(120_000) }),
  });
  expect(big.status).toBe(413);
  expect((await big.json()).error.message).toBe('הבקשה גדולה מדי');
  for (const handle of ['%00', 'a%0Ab']) {
    expect((await fetch(`${app.baseUrl}/social/profiles/${handle}`)).status).toBe(404);
  }
});
