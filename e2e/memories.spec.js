import { expect, test } from './fixtures.js';

const card = (page, title) => page.locator('.timeline .memory', { hasText: title });

test('a memory is written, changed, and shared with the partner', async ({ page, couple, client }) => {
  await page.goto('/memories');
  await page.locator('.space-switch:visible').getByRole('button', { name: 'שלי' }).click();
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  let dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await dialog.getByLabel('מה עשיתם?').fill('שקיעה בחוף');
  await dialog.getByLabel('מתי?').fill('2026-05-01');
  await dialog.getByLabel('כמה מילים לזכור').fill('היה רוח, ונשארנו עד הסוף.');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(card(page, 'שקיעה בחוף')).toBeVisible();
  expect(await client.ok(couple.yoav.cookie, 'GET', `/spaces/${couple.spaceId}/memories`)).toEqual([]);

  await page.getByRole('button', { name: /שקיעה בחוף/ }).click();
  dialog = page.getByRole('dialog', { name: 'עריכת חוויה' });
  await dialog.getByLabel('איפה?').fill('בית ינאי');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(card(page, 'שקיעה בחוף')).toContainText('בית ינאי');

  await page.getByRole('button', { name: /שקיעה בחוף/ }).click();
  await dialog.getByRole('button', { name: /שיתוף|לשתף/ }).click();
  await expect(card(page, 'שקיעה בחוף')).toContainText('משותף');
  const shared = await client.ok(couple.yoav.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
  expect(shared.map((m) => m.title)).toEqual(['שקיעה בחוף']);
});

test('a lost connection keeps the memories on screen, and the bar goes when it returns', async ({ page, context, couple, client }) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'פיקניק' });
  await page.goto('/memories');
  await expect(card(page, 'פיקניק')).toBeVisible();

  const bar = page.getByText('אין חיבור. מוצג מה שנטען קודם.');
  await context.setOffline(true);
  await page.route('**/api/**', (route) => route.abort()); // Firefox lets requests through even when "offline"
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // What coming back to the tab does
  await expect(bar).toBeVisible();
  await expect(card(page, 'פיקניק')).toBeVisible();

  await client.createMemory(couple.yoav, couple.spaceId, { title: 'נוסף בינתיים' });
  await page.unroute('**/api/**');
  await context.setOffline(false);
  await expect(card(page, 'נוסף בינתיים')).toBeVisible();
  await expect(bar).toBeHidden();
});
