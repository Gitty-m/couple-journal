import { expect, test } from './fixtures.js';
import { PASSWORD } from '../server/test/helpers/client.js';

// Deleting an account can't be undone, so its question must say what is true, and its answer must be the one that
// happened. What stays with the partner is counted by the server (GET /users/me/deletion-preview).

const card = (page) => page.locator('.danger-zone');

async function askToDelete(page) {
  await card(page).getByRole('button', { name: 'מחיקת החשבון' }).click();
  await card(page).getByLabel('הסיסמה, לאישור').fill(PASSWORD);
  await card(page).getByRole('button', { name: 'מחיקת החשבון' }).click();
  return page.getByRole('alertdialog', { name: 'למחוק את החשבון?' });
}

test('until it is known what stays with the partner, there is no delete button, only a way to try again', async ({
  page,
  couple: _paired, // the partner, for the question to tell what stays with them
}) => {
  await page.route('**/api/users/me/deletion-preview', (route) =>
    route.fulfill({ status: 500, json: { error: { message: 'תקלה' } } }),
  );
  await page.goto('/settings/leaving');
  await expect(card(page).getByText('לא הצלחנו לבדוק מה יישאר אחרי המחיקה')).toBeVisible();
  await expect(card(page).getByRole('button', { name: 'מחיקת החשבון' })).toHaveCount(0);

  await page.unroute('**/api/users/me/deletion-preview');
  await card(page).getByRole('button', { name: 'לנסות שוב' }).click();
  const question = await askToDelete(page);
  await expect(question).toContainText('נשאר אצל בן/בת הזוג');
  await expect(question).toContainText('נשמרים רק הגיבויים האחרונים');
  await expect(question).not.toContainText('תוך שבוע');
  await question.getByRole('button', { name: 'ביטול' }).click();
});

test('once deleted, a failure after it is not shown as a failure, and the other tabs sign out too', async ({
  page,
  context,
  couple,
  client,
}) => {
  // Signing out with the server after deleting was a second call that could fail; there is no such call now
  let calledLogout = false;
  await page.route('**/api/auth/logout', (route) => {
    calledLogout = true;
    return route.abort();
  });
  const other = await context.newPage();
  await other.goto('/settings');
  await page.goto('/settings/leaving');
  const question = await askToDelete(page);
  await question.getByRole('button', { name: 'מחיקה לתמיד' }).click();

  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText('החשבון נמחק')).toBeVisible();
  await expect(other).toHaveURL(/\/login/, { timeout: 3000 });
  expect(calledLogout).toBe(false);
  expect((await client.api(couple.noa.cookie, 'GET', '/users/me')).status).toBe(401);
});

test('when the answer to the deletion is lost on the way, the journal asks the server whether it happened', async ({
  page,
  couple,
  client,
}) => {
  // The server deletes; its answer never reaches the page
  await page.route('**/api/users/me', async (route) => {
    if (route.request().method() !== 'DELETE') return route.continue();
    await route.fetch();
    return route.abort();
  });
  await page.goto('/settings/leaving');
  const question = await askToDelete(page);
  await question.getByRole('button', { name: 'מחיקה לתמיד' }).click();

  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText('החשבון נמחק')).toBeVisible();
  await expect(page.getByText('ההתחברות פגה')).toHaveCount(0);
  expect((await client.api(couple.noa.cookie, 'GET', '/users/me')).status).toBe(401);
});

test('when the answer is lost and nothing was deleted, the page says so and the account stays', async ({
  page,
  couple,
  client,
}) => {
  // The request never reaches the server
  await page.route('**/api/users/me', (route) =>
    route.request().method() === 'DELETE' ? route.abort() : route.continue(),
  );
  await page.goto('/settings/leaving');
  const question = await askToDelete(page);
  await question.getByRole('button', { name: 'מחיקה לתמיד' }).click();

  await expect(card(page).getByText('החשבון לא נמחק: התשובה לא הגיעה. אפשר לנסות שוב.')).toBeVisible();
  await expect(page).not.toHaveURL(/\/login/);
  expect((await client.api(couple.noa.cookie, 'GET', '/users/me')).status).toBe(200);
});
