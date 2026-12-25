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
  await page.getByRole('button', { name: 'התנתקות', exact: true }).click();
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

test('after Google takes over an account, the notice names the partner and can disconnect', async ({
  page,
  couple,
  client,
}) => {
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

/** Opens a page and waits until it has asked for everything, so that nothing on its way meets the ended session. */
async function openFully(page, path) {
  await Promise.all([page.waitForResponse(/\/notifications\/unread-count$/), page.goto(path)]);
  await page.waitForLoadState('networkidle');
}

/** Signs in on the login page, where an ended session leads. */
async function signInAgain(page, user) {
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('אימייל').fill(user.email);
  await page.getByLabel('סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'כניסה' }).click();
}

test('a session that ended is noticed on a refresh, said once, and signing in leads back to the same place', async ({
  page,
  user,
}) => {
  await page.addInitScript(() => {
    window.toasts = [];
    new MutationObserver((changes) => {
      for (const node of changes.flatMap((c) => [...c.addedNodes]))
        if (node.classList?.contains('toast')) window.toasts.push(node.textContent);
    }).observe(document, { childList: true, subtree: true });
  });
  await openFully(page, '/?view=year&date=2026-03-01');
  await page.context().clearCookies();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // Asks for several things at once

  await signInAgain(page, user);
  await expect(page).toHaveURL(/\/\?view=year&date=2026-03-01$/);
  await expect(page.locator('.calendar-block')).toBeVisible();
  expect(await page.evaluate(() => window.toasts)).toEqual(['ההתחברות פגה. נכנסים מחדש']);
});

test('a session that ended is noticed on the way to another page, and signing in leads there', async ({
  page,
  user,
}) => {
  await openFully(page, '/');
  await page.context().clearCookies();
  await page.locator('a[href="/memories"]:visible').first().click();
  await signInAgain(page, user);
  await expect(page).toHaveURL(/\/memories$/);
  await expect(page.getByRole('heading', { level: 1, name: 'החוויות שלנו' })).toBeVisible();
});

test('a forgotten password: the recovery code saved in the settings chooses a new one', async ({ page, user }) => {
  await page.goto('/settings/account');
  const card = page.locator('#recovery');
  await card.getByRole('button', { name: 'יצירת קוד שחזור' }).click();
  await card.getByLabel('הסיסמה הנוכחית').fill(PASSWORD);
  await card.getByRole('button', { name: 'יצירת הקוד' }).click();
  const code = await card.locator('code').textContent();
  expect(code).toMatch(/^([A-Z2-9]{4}-){4}[A-Z2-9]{4}$/);
  await expect(card).toContainText('יש קוד שחזור מ־');

  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByRole('link', { name: 'שכחתי סיסמה' }).click();
  await expect(page).toHaveURL(/\/recover$/);
  // The address changes a moment before the page, and the login page has an email field too
  await expect(page.getByRole('heading', { level: 1, name: 'שכחתי סיסמה' })).toBeVisible();
  await page.getByLabel('אימייל').fill(user.email);
  await page.getByLabel('קוד השחזור').fill(code.toLowerCase());
  await page.getByLabel('הסיסמה החדשה').fill('a fresh pass phrase');
  await page.getByRole('button', { name: 'שמירת הסיסמה וכניסה' }).click();
  await expect(page).not.toHaveURL(/\/(recover|login)$/);

  await page.goto('/settings/account');
  await expect(page.locator('#recovery')).toContainText('אם תשכחו את הסיסמה'); // the code was used up
});
