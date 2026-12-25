import { expect, test } from './fixtures.js';

test.use({ serviceWorkers: 'allow' });

test('the journal last seen here opens without a connection, and a sign-out erases it', async ({
  page,
  context,
  couple,
  client,
}) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'שקיעה בחוף' });
  await page.goto('/memories');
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

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.timeline')).toContainText('שקיעה בחוף');
  await expect(page.getByRole('status').filter({ hasText: 'אין חיבור' }).first()).toBeVisible();

  await context.setOffline(false);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'התנתקות', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith('zugi-data-')).length))
    .toBe(0);
});
