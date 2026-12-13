import { randomUUID } from 'node:crypto';
import { expect, PASSWORD, test } from './fixtures.js';

test('sign up, skip the details, reach our space, sign out and in again', async ({ page }) => {
  const email = `e2e-${randomUUID()}@example.com`;
  await page.goto('/');
  await expect(page).toHaveURL(/\/register$/); // First time on this device
  await page.getByLabel('אימייל').fill(email);
  await page.getByLabel('סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'הרשמה' }).click();

  await expect(page).toHaveURL(/\/welcome$/);
  await page.getByRole('link', { name: 'אדלג בינתיים' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'המרחב שלנו' })).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('button', { name: /התנתקות|יציאה/ }).click();
  await expect(page).toHaveURL(/\/login$/); // Not a first-time visitor any more
  await page.getByLabel('אימייל').fill(email);
  await page.getByLabel('סיסמה').fill('not-the-password');
  await page.getByRole('button', { name: 'כניסה' }).click();
  await expect(page.getByRole('alert')).toContainText('אימייל או סיסמה שגויים');

  await page.getByLabel('סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'כניסה' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page).not.toHaveURL(/login/);
});

test('after Google takes over an account, the notice names the partner and can disconnect', async ({ page, couple, client }) => {
  // Google itself can't be used here, so the sign-in's answer says it happened (the server side is in google-link.test.js).
  await page.context().clearCookies();
  await page.route('**/api/auth/login', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), linked: true } });
  });
  await page.goto('/login');
  await page.getByLabel('אימייל').fill(couple.noa.email);
  await page.getByLabel('סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'כניסה' }).click();

  const notice = page.getByRole('dialog', { name: 'החשבון חובר ל־Google' });
  await expect(notice).toContainText('יואב');
  await notice.getByRole('button', { name: 'ניתוק היומן הזוגי' }).click();
  await expect(notice).toBeHidden();
  expect((await client.spaces(couple.yoav)).map((s) => s.type)).toEqual(['personal']);
});
