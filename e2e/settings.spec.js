import { expect, test } from './fixtures.js';

test('the settings are a short menu: each group opens on its own page, and back', async ({ page, couple }) => {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { level: 1, name: 'הגדרות' })).toBeVisible();
  await page.getByRole('link', { name: /הפרופיל והחשבון/ }).click();
  await expect(page).toHaveURL(/\/settings\/account$/);
  await expect(page.getByLabel('השם שלך')).toBeVisible();
  await expect(page.getByRole('button', { name: 'התנתקות מכל המכשירים' })).toBeVisible();
  await page.goBack(); // ("חזרה" is there on a phone; a computer has the sidebar)
  await expect(page).toHaveURL(/\/settings$/);

  // An older link to a part of the long page opens the page that has it
  await page.goto('/settings#backup');
  await expect(page).toHaveURL(/\/settings\/data#backup$/);
  await expect(page.locator('#backup')).toBeVisible();
  await page.goto('/settings/nothing-here');
  await expect(page).toHaveURL(/\/settings$/);
  expect(couple.spaceId).toBeTruthy();
});

test('dark, light or like the device: it changes at once, and stays on this device', async ({ page, couple }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/settings/device');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');
  const choices = page.getByRole('radiogroup', { name: 'מראה' });
  await expect(choices.getByRole('radio', { name: 'כמו במכשיר' })).toBeChecked();

  await choices.getByText('כהה').click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(13, 33, 37)');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('radio', { name: 'כהה' })).toBeChecked();

  await page.getByRole('radiogroup', { name: 'מראה' }).getByText('כמו במכשיר').click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark'); // follows the device as it changes
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(couple.spaceId).toBeTruthy();
});
