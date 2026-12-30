import net from 'node:net';
import { expect, test } from './fixtures.js';

test.use({ serviceWorkers: 'allow' });

/**
 * A way to the server that can really be cut: `context.setOffline` stops the page in Firefox, but not its service
 * worker, which goes on reaching the server. While it's cut, a connection is dropped at once: on Windows a closed port
 * is refused only after seconds.
 */
async function openLine(baseURL) {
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
  // A free port of its own: tests run side by side, in more than one run at once
  await new Promise((resolve) => line.listen(0, '127.0.0.1', resolve));
  const port = line.address().port;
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
}) => {
  const line = await openLine(baseURL);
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
}) => {
  const line = await openLine(baseURL);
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

test('a whole list drops what was kept of items it no longer has, and of journals no longer open', async ({
  page,
  baseURL,
  couple,
  client,
}) => {
  const line = await openLine(baseURL);
  const gone = await client.createMemory(couple.noa, couple.spaceId, { title: 'יימחק ברשימה' });
  await page.goto(`${line.url}/memories`);
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).active));
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.goto(`${line.url}/memories/${gone.id}`);
  await expect(page.getByRole('heading', { name: 'יימחק ברשימה' })).toBeVisible();
  const keptOf = (part) =>
    page.evaluate(async (part) => {
      const [name] = (await caches.keys()).filter((n) => n.startsWith('zugi-data-'));
      const keys = name ? await (await caches.open(name)).keys() : [];
      return keys.filter((request) => new URL(request.url).pathname.includes(part)).length;
    }, part);
  await expect.poll(() => keptOf(`/memories/${gone.id}`)).toBeGreaterThan(0); // its own, and its comments

  // Yoav deletes it. Noa opens only the list, not the memory: the list is enough to drop it
  await client.ok(couple.yoav.cookie, 'DELETE', `/spaces/${couple.spaceId}/memories/${gone.id}`);
  await page.goto(`${line.url}/memories`);
  await expect.poll(() => keptOf(`/memories/${gone.id}`)).toBe(0);

  // Yoav disconnects. The list of journals is enough to drop all that was kept of the shared one
  await client.ok(couple.yoav.cookie, 'DELETE', '/couple');
  await page.goto(`${line.url}/`);
  await expect.poll(() => keptOf(`/spaces/${couple.spaceId}/`)).toBe(0);
  line.close();
});

test('a memory gone from one list is dropped wherever it was kept: the other journal, its photo, other lists', async ({
  page,
  baseURL,
  couple,
  client,
}) => {
  const line = await openLine(baseURL);
  const gone = await client.createMemoryWithPhoto(couple.yoav, couple.spaceId, { title: 'נלקח בחזרה' });
  await client.createMemory(couple.yoav, couple.spaceId, { title: 'נשאר ביומן' });
  const idea = await client.ok(couple.yoav.cookie, 'POST', `/spaces/${couple.spaceId}/ideas`, {
    category: 'dates',
    text: 'רעיון שיימחק',
  });
  await page.goto(`${line.url}/memories`);
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).active));
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.goto(`${line.url}/memories/${gone.id}`);
  await expect(page.getByRole('heading', { name: 'נלקח בחזרה' })).toBeVisible();
  await page.goto(`${line.url}/ideas`);
  await expect(page.getByText('רעיון שיימחק').first()).toBeVisible();
  // The same memory, through the personal journal, which lists the shared ones too
  await page.getByRole('button', { name: 'שלי' }).first().click();
  await page.goto(`${line.url}/memories/${gone.id}`);
  await expect(page.getByRole('heading', { name: 'נלקח בחזרה' })).toBeVisible();
  await page.goto(`${line.url}/ideas`);
  await expect(page.getByText('רעיון שיימחק').first()).toBeVisible();

  const kept = (text) =>
    page.evaluate(async (text) => {
      const [name] = (await caches.keys()).filter((n) => n.startsWith('zugi-data-'));
      const cache = await caches.open(name);
      let count = 0;
      for (const request of await cache.keys()) {
        const body = new URL(request.url).pathname.endsWith('/file')
          ? ''
          : ((await (await cache.match(request))?.text()) ?? '');
        if (request.url.includes(text) || body.includes(text)) count += 1;
      }
      return count;
    }, text);
  const photo = gone.photos[0].id;
  await expect.poll(() => kept(gone.id)).toBeGreaterThan(1);
  await expect.poll(() => kept(photo)).toBeGreaterThan(0);

  // Yoav takes the memory back to his own journal and deletes the idea. Noa sees one list of each, once
  await client.ok(couple.yoav.cookie, 'POST', `/spaces/${couple.spaceId}/memories/${gone.id}/move`, {
    spaceId: couple.yoav.spaceId,
  });
  await client.ok(couple.yoav.cookie, 'DELETE', `/spaces/${couple.spaceId}/ideas/${idea.id}`);
  // Each page waits for its fresh list: one left before it came would take its answer away with it
  await page.goto(`${line.url}/memories`);
  await expect(page.locator('.timeline')).toContainText('נשאר ביומן');
  await expect(page.locator('.timeline')).not.toContainText('נלקח בחזרה');
  await page.goto(`${line.url}/ideas`);
  await expect(page.getByText('רעיון שיימחק')).toHaveCount(0);
  // The worker does it after the answers reached the page, one at a time: on a loaded machine that takes a while
  const after = { timeout: 30_000 };
  await expect.poll(() => kept(gone.id), after).toBe(0);
  await expect.poll(() => kept(photo), after).toBe(0);
  await expect.poll(() => kept('רעיון שיימחק'), after).toBe(0);

  line.cut();
  await page.goto(`${line.url}/memories/${gone.id}`);
  await expect(page.getByRole('heading', { name: 'נלקח בחזרה' })).toHaveCount(0);
  line.close();
});
