import { day, expect, test } from './fixtures.js';

test('an event added from the calendar shows on the events page, and can be changed and deleted', async ({
  page,
  couple,
}) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/');
  await page.locator('.calendar-block').getByRole('button', { name: '+ אירוע', exact: true }).first().click();
  let dialog = page.getByRole('dialog', { name: 'אירוע חדש' });
  await dialog.getByLabel('שם האירוע').fill('ארוחת ערב');
  await dialog.getByLabel('תאריך').fill(day(3));
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('/events');
  await page.getByRole('button', { name: /ארוחת ערב/ }).click();
  dialog = page.getByRole('dialog', { name: 'עריכת אירוע' });
  await dialog.getByLabel('שם האירוע').fill('ארוחת בוקר');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(page.getByRole('button', { name: /ארוחת בוקר/ })).toBeVisible();

  await page.getByRole('button', { name: /ארוחת בוקר/ }).click();
  await dialog.getByRole('button', { name: 'מחיקת האירוע' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'מחיקה' }).click();
  await expect(page.getByText('עוד לא הוספתם אירועים.')).toBeVisible();
});
