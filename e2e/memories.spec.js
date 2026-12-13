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

  await page.getByRole('link', { name: /שקיעה בחוף/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'שקיעה בחוף' })).toBeVisible();
  await page.getByRole('button', { name: 'עריכה' }).click();
  dialog = page.getByRole('dialog', { name: 'עריכת חוויה' });
  await dialog.getByLabel('איפה?').fill('בית ינאי');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  const story = page.locator('.memory-view');
  await expect(story).toContainText('בית ינאי');

  await page.getByRole('button', { name: 'עריכה' }).click();
  await dialog.getByRole('button', { name: /שיתוף|לשתף/ }).click();
  await expect(story).toContainText('משותף');
  const shared = await client.ok(couple.yoav.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
  expect(shared.map((m) => m.title)).toEqual(['שקיעה בחוף']);
});

test('memories are read one after the other, and going back returns to the same place in the list', async ({ page, couple, client }) => {
  for (let i = 1; i <= 12; i++) {
    const date = `2025-01-${String(i).padStart(2, '0')}`;
    await client.createMemory(couple.noa, couple.spaceId, { title: `יום ${i}`, date, text: 'היה טוב. '.repeat(30) });
  }
  const title = (name) => page.getByRole('heading', { level: 1, name, exact: true });
  await page.goto('/memories');
  await page.getByRole('link', { name: /יום 2(?!\d)/ }).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(200);

  await page.getByRole('link', { name: /יום 2(?!\d)/ }).click();
  await expect(title('יום 2')).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole('link', { name: 'הבאה' }).click();
  await expect(title('יום 1')).toBeVisible();
  await expect(page.getByRole('link', { name: 'הבאה' })).toBeHidden(); // The oldest one
  await page.getByRole('link', { name: 'הקודמת' }).click();
  await expect(title('יום 2')).toBeVisible();

  await page.goBack();
  await expect(card(page, 'יום 12')).toBeAttached();
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(5);
});

test("a photo opens large; a deleted memory leads to the list, and one from my journal isn't in ours", async ({ page, couple, client }) => {
  const memory = await client.createMemoryWithPhoto(couple.noa, couple.spaceId, { title: 'טיול' });
  const mine = await client.createMemory(couple.noa, couple.noa.spaceId, { title: 'רק שלי' });
  await page.goto(`/memories/${memory.id}`);
  await page.getByRole('button', { name: 'הגדלת התמונה (1 מתוך 1)' }).click();
  await expect(page.getByRole('dialog', { name: 'טיול' })).toBeVisible();
  await page.keyboard.press('Escape');

  page.on('dialog', (question) => question.accept());
  await page.getByRole('button', { name: 'עריכה' }).click();
  await page.getByRole('dialog', { name: 'עריכת חוויה' }).getByRole('button', { name: 'מחיקה' }).click();
  await expect(page).toHaveURL(/\/memories$/);

  const journal = (name) => page.locator('.space-switch:visible').getByRole('button', { name });
  await journal('שלי').click();
  await page.getByRole('link', { name: /רק שלי/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'רק שלי' })).toBeVisible();
  await journal('שלנו').click();
  await expect(page).toHaveURL(/\/memories$/);
  await page.goto(`/memories/${mine.id}`);
  await expect(page.getByText('החוויה לא נמצאה')).toBeVisible();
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
