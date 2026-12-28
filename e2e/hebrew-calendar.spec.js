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
  await dialog.getByLabel('תאריך', { exact: true }).fill('2027-03-23');
  await expect(dialog.getByText('י״ד באדר ב׳ תשפ״ז')).toBeVisible();

  await page.goto('/settings/device');
  await page.getByRole('checkbox', { name: 'תאריכים עבריים וחגים' }).uncheck();
  await openDecember(page); // Remembered
  await expect(calendar.locator('.cal-title')).toHaveText('דצמבר 2026');
  await expect(calendar.locator('.cal-cell.today')).toHaveText('13');
  await expect(calendar.getByRole('button', { name: '13 בדצמבר 2026', exact: true })).toBeVisible();
  await expect(calendar.getByText(/טבת/)).toHaveCount(0);
});

test('a wedding after sunset returns every year on its Hebrew date', async ({ page, couple }) => {
  expect(couple.spaceId).toBeTruthy();
  await openDecember(page);
  await page.getByRole('button', { name: '+ אירוע', exact: true }).click();
  let dialog = page.getByRole('dialog', { name: 'אירוע חדש' });
  await dialog.getByText('יום נישואין', { exact: true }).click();
  await dialog.getByLabel('שם האירוע').fill('החתונה שלנו');
  await dialog.getByLabel('תאריך', { exact: true }).fill('2021-02-25');
  await expect(dialog.getByLabel('חוזר', { exact: true })).toHaveValue('yearly');
  await dialog.getByText('לפי התאריך העברי').click();
  await expect(dialog.getByText('י״ג באדר תשפ״א')).toBeVisible();
  await dialog.getByRole('checkbox', { name: 'היה אחרי השקיעה' }).check();
  await expect(dialog.getByText('י״ד באדר תשפ״א')).toBeVisible();
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(dialog).toBeHidden();

  // 14 Adar II 5787
  await page.goto('/events');
  const row = page.getByRole('button', { name: /החתונה שלנו/ });
  await expect(row).toContainText('23 במרץ');
  await expect(row).toContainText('י״ד באדר ב׳');
  await expect(row).toContainText('6 שנים');
  await row.click();
  dialog = page.getByRole('dialog', { name: 'עריכת אירוע' });
  await expect(dialog.getByRole('radio', { name: 'לפי התאריך העברי' })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: 'היה אחרי השקיעה' })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.goto('/?view=month&date=2027-03-23');
  await expect(page.locator('.cal-agenda').getByRole('button', { name: /החתונה שלנו/ })).toBeVisible();
});

test('holidays are in the calendar, beside the events and not among them', async ({ page, couple, client }, info) => {
  await client.ok(couple.noa.cookie, 'POST', `/spaces/${couple.spaceId}/events`, {
    title: 'סופגניות אצל סבתא',
    type: 'date',
    date: '2026-12-08',
  });
  await openDecember(page);
  const calendar = page.locator('.calendar');
  const day = page.getByRole('button', { name: '8 בדצמבר 2026, כ״ח בכסלו תשפ״ז, חנוכה, אירוע אחד' });
  const cell = calendar.locator('.cal-cell', { has: day });
  if (info.project.name.endsWith('phone')) await expect(cell.locator('.cal-holiday-line')).toBeVisible();
  else await expect(cell.getByText('חנוכה')).toBeVisible();

  await day.click();
  const agenda = calendar.locator('.cal-agenda');
  await expect(agenda.getByRole('heading')).toContainText('חנוכה');
  await expect(agenda.locator('.list > *')).toHaveCount(1);
  await calendar.getByRole('tab', { name: 'שבוע' }).click();
  await expect(calendar.locator('.cal-week').getByText('חנוכה')).toHaveCount(7);

  await page.goto('/events');
  await expect(page.getByText('סופגניות אצל סבתא')).toBeVisible();
  await expect(page.getByText('חנוכה')).toHaveCount(0);

  await page.goto('/settings/device');
  await page.getByRole('checkbox', { name: 'תאריכים עבריים וחגים' }).uncheck();
  await openDecember(page);
  await expect(calendar.locator('.cal-grid')).toBeVisible();
  await expect(calendar.locator('.cal-holiday, .cal-holiday-line')).toHaveCount(0);
});
