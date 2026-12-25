import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { build } from 'vite';
import { createClient } from '../server/test/helpers/client.js';
import { expect, test } from './fixtures.js';

// Two versions of the app that were really built, one after the other, behind one address: what an open journal does when
// the server already has the newer one. It has a server of its own, since the others must not change under their tests.
const CLIENT = fileURLToPath(new URL('../client', import.meta.url));
const SERVER = fileURLToPath(new URL('./server.js', import.meta.url));
const PORT = 4700 + 10 * (Number(process.env.E2E_SLOT) || 0);

/** The whole app, with `note` in its main file and in the globe's, so that the files of every version have other names. */
async function buildVersion(outDir, note) {
  const touched = /client\/src\/(main|features\/places\/Journey)\.jsx$/;
  await build({
    root: CLIENT,
    logLevel: 'error',
    build: { outDir, emptyOutDir: true },
    plugins: [
      {
        name: 'another-version',
        transform: (code, id) => (touched.test(id) ? `${code}\n;globalThis.builtAs = '${note}';` : null),
      },
    ],
  });
}

test.describe.configure({ mode: 'serial' });

let dir, dist, server, base, client, user;

/** What a new version does to the server: the old files are gone, and the same address gives the new ones. */
const serve = async (name) => {
  await fs.rm(dist, { recursive: true, force: true });
  await fs.cp(path.join(dir, name), dist, { recursive: true });
};

// eslint-disable-next-line no-empty-pattern
test.beforeAll(async ({}, testInfo) => {
  test.setTimeout(180_000);
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'zugi-update-'));
  dist = path.join(dir, 'dist');
  await buildVersion(path.join(dir, 'old'), 'old');
  await buildVersion(path.join(dir, 'new'), 'new');
  await serve('old');

  const port = PORT + testInfo.parallelIndex;
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, [SERVER], {
    env: { ...process.env, E2E_PORT: String(port), E2E_DIR: dir, CLIENT_DIST: dist },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (text) => String(text).includes('ready') && resolve());
    server.once('exit', () => reject(new Error('the server stopped')));
  });
  client = createClient(`${base}/api`);
});

test.afterAll(async () => {
  server?.kill();
  await new Promise((resolve) => (server?.exitCode === null ? server.once('exit', resolve) : resolve()));
  await fs.rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test.beforeEach(async ({ context }) => {
  await serve('old');
  user = await client.register(`e2e-${randomUUID()}`, { name: 'נועה' });
  const [name, value] = user.cookie.split('=');
  await context.addCookies([{ name, value, url: base, httpOnly: true, sameSite: 'Lax' }]);
});

const bar = (page) => page.getByRole('region', { name: 'עדכון היומן' });
const builtAs = (page) => page.evaluate(() => globalThis.builtAs);
/** What coming back to the tab does. */
const comeBack = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
const update = (page) => bar(page).getByRole('button', { name: 'לעדכן עכשיו' });

test('two open tabs, one with a draft: each is offered the new version, and nothing written is lost', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await page.goto(`${base}/memories`);
  await other.goto(`${base}/events`);
  await comeBack(page);
  await expect(bar(page)).toBeHidden(); // Nothing new yet

  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  await page.getByLabel('מה עשיתם?').fill('ערב על הגג');
  await serve('new');
  await comeBack(page);
  await comeBack(other);

  await update(other).click();
  await expect(other.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(bar(other)).toBeHidden();
  await expect.poll(() => builtAs(other)).toBe('new');

  // This one is in the middle of writing: the offer waits behind the form, and nothing reloads
  await expect(bar(page)).toBeVisible();
  expect(await builtAs(page)).toBe('old');
  await expect(page.getByLabel('מה עשיתם?')).toHaveValue('ערב על הגג');
  await page.reload();
  expect(await builtAs(page)).toBe('new');
  await page.getByRole('button', { name: /חוויה שעוד לא נשמרה/ }).click();
  await expect(page.getByLabel('מה עשיתם?')).toHaveValue('ערב על הגג');
});

test('"later" is quiet about this version, also when coming back to the tab', async ({ page }) => {
  await page.goto(`${base}/events`);
  await serve('new');
  await comeBack(page);
  await bar(page).getByRole('button', { name: 'אחר כך' }).click();
  await expect(bar(page)).toBeHidden();
  const asked = page.waitForResponse('**/api/version');
  await comeBack(page);
  await asked;
  await expect(bar(page)).toBeHidden();
  expect(await builtAs(page)).toBe('old');
});

test('an update that was asked for in the middle of typing waits until it is saved', async ({ page }) => {
  await page.goto(`${base}/settings/account`);
  await page.getByLabel('השם שלך').fill('נועה לוי');
  await serve('new');
  await comeBack(page);
  await update(page).click();
  await expect(bar(page)).toContainText('יש כאן משהו שעוד לא נשמר. היומן יתעדכן כשתסיימו.');
  expect(await builtAs(page)).toBe('old');
  await expect(page.getByLabel('השם שלך')).toHaveValue('נועה לוי');

  await page.getByRole('button', { name: 'שמירה' }).first().click();
  await expect.poll(() => builtAs(page).catch(() => null)).toBe('new');
  await expect(page.getByLabel('השם שלך')).toHaveValue('נועה לוי');
});

test('a part of the old version that is gone offers the update instead of failing', async ({ page }) => {
  const { id } = await client.uploadPhoto(user, user.spaceId, { latitude: 32.08, longitude: 34.78 });
  await client.createMemory(user, user.spaceId, { title: 'בים', photoIds: [id] });
  await page.goto(`${base}/more`);
  await serve('new');
  await page
    .getByRole('main')
    .getByRole('link', { name: /מקומות/ })
    .click();
  const notice = page.getByRole('alert');
  await expect(notice).toContainText('הגלובוס לא נטען');
  await notice.getByRole('button', { name: 'לעדכן עכשיו' }).click();
  await expect(page.getByRole('main').getByText('בים').first()).toBeVisible();
  expect(await builtAs(page)).toBe('new');
});
