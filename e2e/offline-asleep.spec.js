import { expect, test } from './fixtures.js';
import { openLine } from './line.js';

test.use({ serviceWorkers: 'allow' });

const PORT = 4740 + 10 * (Number(process.env.E2E_SLOT) || 0);

/** Until the worker keeps the journal, as it does by itself a moment after the first look. */
const untilKept = (page, path) =>
  expect
    .poll(
      () =>
        page.evaluate(async (asked) => {
          for (const name of await caches.keys())
            if (name.startsWith('zugi-data-') && (await (await caches.open(name)).match(asked))) return true;
          return false;
        }, path),
      { timeout: 20_000 },
    )
    .toBe(true);

test('after one visit it opens without a connection, and so does a memory that was never opened here', async ({
  page,
  baseURL,
  couple,
  client,
}, testInfo) => {
  const line = await openLine(baseURL, PORT + testInfo.parallelIndex);
  await client.createMemory(couple.noa, couple.spaceId, { title: 'שקיעה בחוף', text: 'ישבנו עד שהחשיך' });
  const idea = { category: 'gifts', text: 'ספר בישול' };
  await client.ok(couple.noa.cookie, 'POST', `/spaces/${couple.spaceId}/ideas`, idea);
  await page.goto(line.url);
  await untilKept(page, `/api/spaces/${couple.spaceId}/ideas?category=wishes`); // the last of the lists

  line.cut();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('המרחב שלנו');
  await expect(page.getByText('אין חיבור. מוצג מה שנטען קודם.')).toBeVisible();
  await page.goto(`${line.url}/memories`);
  await page.getByRole('link', { name: /שקיעה בחוף/ }).click();
  await expect(page.getByText('ישבנו עד שהחשיך')).toBeVisible();
  await page.goto(`${line.url}/ideas`); // Never opened here either, in any of its tabs
  await page
    .getByRole('radio', { name: 'מתנות' })
    .or(page.getByRole('tab', { name: 'מתנות' }))
    .click();
  await expect(page.getByText('ספר בישול')).toBeVisible();
  line.close();
});

test('a computer that says nothing: the journal opens from what was kept, and catches up when it answers', async ({
  page,
  baseURL,
  couple,
  client,
}, testInfo) => {
  const line = await openLine(baseURL, PORT + testInfo.parallelIndex);
  await client.createMemory(couple.noa, couple.spaceId, { title: 'שקיעה בחוף' });
  await page.goto(`${line.url}/memories`);
  await untilKept(page, `/api/spaces/${couple.spaceId}/ideas`);

  line.fallSilent();
  await page.reload({ timeout: 10_000, waitUntil: 'commit' });
  await expect(page.locator('.timeline')).toContainText('שקיעה בחוף', { timeout: 10_000 });
  await expect(page.getByText('אין חיבור. מוצג מה שנטען קודם.')).toBeVisible();

  await client.createMemory(couple.yoav, couple.spaceId, { title: 'בינתיים' });
  line.restore();
  await expect(page.locator('.timeline')).toContainText('בינתיים', { timeout: 40_000 });
  await expect(page.getByText('אין חיבור. מוצג מה שנטען קודם.')).toBeHidden();
  line.close();
});
