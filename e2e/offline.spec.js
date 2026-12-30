import net from 'node:net';
import { expect, test } from './fixtures.js';

test.use({ serviceWorkers: 'allow' });

const PORT = 4720;

/**
 * A way to the server that can really be cut: `context.setOffline` stops the page in Firefox, but not its service
 * worker, which goes on reaching the server. While it's cut, a connection is dropped at once: on Windows a closed port
 * is refused only after seconds.
 */
async function openLine(baseURL, port) {
  const { hostname, port: serverPort } = new URL(baseURL);
  const open = new Set();
  let isCut = false;
  const join = (from, to) => {
    open.add(from);
    from.on('error', () => {});
    from.on('close', () => {
      open.delete(from);
      to.destroy();
    });
    from.pipe(to);
  };
  const line = net.createServer((browser) => {
    if (isCut) return browser.destroy();
    const server = net.connect(Number(serverPort), hostname);
    join(browser, server);
    join(server, browser);
  });
  await new Promise((resolve) => line.listen(port, '127.0.0.1', resolve));
  const cut = () => {
    isCut = true;
    open.forEach((socket) => socket.destroy());
  };
  return {
    url: `http://127.0.0.1:${port}`,
    cut,
    restore: () => (isCut = false),
    close: () => {
      cut();
      line.close();
    },
  };
}

test('the journal last seen here opens without a connection, and a sign-out erases it', async ({
  page,
  baseURL,
  couple,
  client,
}, testInfo) => {
  const line = await openLine(baseURL, PORT + testInfo.parallelIndex);
  await client.createMemory(couple.noa, couple.spaceId, { title: 'שקיעה בחוף' });
  await page.goto(`${line.url}/memories`);
  await expect(page.locator('.timeline')).toContainText('שקיעה בחוף');
  // The worker starts after the first look; the next look goes through it and keeps what it shows
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).active));
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.reload();
  await expect(page.locator('.timeline')).toContainText('שקיעה בחוף');
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith('zugi-data-')).length))
    .toBe(1);

  line.cut();
  await page.reload();
  await expect(page.locator('.timeline')).toContainText('שקיעה בחוף');
  await expect(page.getByRole('status').filter({ hasText: 'אין חיבור' }).first()).toBeVisible();

  line.restore();
  await page.goto(`${line.url}/settings`);
  await page.getByRole('button', { name: 'התנתקות', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith('zugi-data-')).length))
    .toBe(0);
  line.close();
});

test('what the server no longer shows is not shown again without a connection', async ({
  page,
  baseURL,
  couple,
  client,
}, testInfo) => {
  const line = await openLine(baseURL, PORT + 10 + testInfo.parallelIndex);
  const memory = await client.createMemory(couple.noa, couple.spaceId, { title: 'נמחק אחר כך' });
  await page.goto(`${line.url}/memories`);
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).active));
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  // Opened once with the worker there: it keeps the memory
  await page.goto(`${line.url}/memories/${memory.id}`);
  await expect(page.getByRole('heading', { name: 'נמחק אחר כך' })).toBeVisible();
  const keptAnswer = () =>
    page.evaluate(async (id) => {
      const [name] = (await caches.keys()).filter((n) => n.startsWith('zugi-data-'));
      const keys = name ? await (await caches.open(name)).keys() : [];
      return keys.some((request) => new URL(request.url).pathname.endsWith(`/memories/${id}`));
    }, memory.id);
  await expect.poll(keptAnswer).toBe(true);

  // Yoav moves it to the trash; Noa's next look is refused, and that drops what was kept
  await client.ok(couple.yoav.cookie, 'DELETE', `/spaces/${couple.spaceId}/memories/${memory.id}`);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'נמחק אחר כך' })).toHaveCount(0);
  await expect.poll(keptAnswer).toBe(false);

  line.cut();
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'אין חיבור' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'נמחק אחר כך' })).toHaveCount(0);
  line.close();
});
