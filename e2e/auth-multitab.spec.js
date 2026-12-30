import { expect, test } from './fixtures.js';
import { PASSWORD } from '../server/test/helpers/client.js';

// The tabs of one browser share one sign-in. What one tab does to it, the others follow at once: they used to go on
// showing the journal until their next refresh (20 to 30 seconds).
const AT_ONCE = { timeout: 3000 };

test('signing out in one tab signs out every tab of the journal at once', async ({ page, context, couple, client }) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'שקיעה בחוף' });
  const other = await context.newPage();
  await other.goto('/settings');
  await expect(other.getByText(couple.noa.email)).toBeVisible();
  const third = await context.newPage();
  await third.goto('/memories');
  await expect(third.getByText('שקיעה בחוף')).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('button', { name: 'התנתקות', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);

  for (const tab of [other, third]) {
    await expect(tab).toHaveURL(/\/login/, AT_ONCE);
    await expect(tab.getByText(couple.noa.email)).toHaveCount(0);
    await expect(tab.getByText('שקיעה בחוף')).toHaveCount(0);
  }
  await expect(other.getByText('יצאת מהחשבון בחלון אחר')).toBeVisible();
});

test('signing in as someone else in one tab: the other tab leaves the first account and shows the second', async ({
  page,
  context,
  couple,
}) => {
  const other = await context.newPage();
  await other.goto('/settings');
  await expect(other.getByText(couple.noa.email)).toBeVisible();

  // A sign-out that the other tab heard, then Yoav signs in in this one
  await page.goto('/settings');
  await page.getByRole('button', { name: 'התנתקות', exact: true }).click();
  await expect(other).toHaveURL(/\/login/, AT_ONCE);
  await page.getByLabel('אימייל').fill(couple.yoav.email);
  await page.getByLabel('סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'כניסה' }).click();
  await expect(page).not.toHaveURL(/\/login/);

  // The other tab follows to Yoav's journal, with nothing of Noa's
  await expect(other).not.toHaveURL(/\/login/, AT_ONCE);
  await other.goto('/settings');
  await expect(other.getByText(couple.yoav.email)).toBeVisible();
  await expect(other.getByText(couple.noa.email)).toHaveCount(0);
});
