import { expect, test } from './fixtures.js';

/** The calendar on 13 December 2026, whatever day the tests run on. */
async function openDecember(page) {
  await page.clock.setFixedTime('2026-12-13T09:00:00Z');
  await page.goto('/');
  await expect(page.locator('.calendar-block')).toBeVisible();
}

test('Hebrew dates sit beside the regular ones, until they are switched off', async ({ page, couple }) => {
  expect(couple.spaceId).toBeTruthy();
  await openDecember(page);
  const calendar = page.locator('.calendar');
  await expect(calendar.locator('.cal-title')).toHaveText('דצמבר 2026כסלו–טבת תשפ״ז');
  await expect(calendar.locator('.cal-cell.today')).toHaveText(/13\s*ג׳/);
  await expect(calendar.getByRole('button', { name: '13 בדצמבר 2026, ג׳ בטבת תשפ״ז' })).toBeVisible();
  await expect(calendar.locator('.cal-agenda h2')).toContainText('ג׳ בטבת תשפ״ז');
  await calendar.getByRole('tab', { name: 'שבוע' }).click();
  await expect(calendar.getByRole('button', { name: /^יום ראשון\s*13\s*ג׳ בטבת$/ })).toBeVisible();

  await page.getByRole('button', { name: '+ אירוע', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'אירוע חדש' });
  await dialog.getByLabel('תאריך').fill('2027-03-23');
  await expect(dialog.getByText('י״ד באדר ב׳ תשפ״ז')).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('checkbox', { name: 'תאריכים עבריים' }).uncheck();
  await openDecember(page); // Remembered
  await expect(calendar.locator('.cal-title')).toHaveText('דצמבר 2026');
  await expect(calendar.locator('.cal-cell.today')).toHaveText('13');
  await expect(calendar.getByRole('button', { name: '13 בדצמבר 2026', exact: true })).toBeVisible();
  await expect(calendar.getByText(/טבת/)).toHaveCount(0);
});
