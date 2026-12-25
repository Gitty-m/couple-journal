import { expect, test } from './fixtures.js';

test.use({ reducedMotion: 'no-preference' });

test('pages and dialogs move: a deletion breaks the dialog into light pieces that leave nothing behind', async ({
  page,
  couple,
  client,
}) => {
  await client.ok(couple.noa.cookie, 'POST', `/spaces/${couple.spaceId}/events`, {
    title: 'ערב סרט',
    date: '2031-03-02',
    type: 'date',
  });
  await page.goto('/events');
  await expect(page.locator('main')).toHaveClass(/page-in/);
  await page.getByText('ערב סרט').click();
  const dialog = page.getByRole('dialog', { name: 'עריכת אירוע' });
  await dialog.getByRole('button', { name: 'מחיקת האירוע' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /מחיקה|להעביר/ })
    .click();
  // The pieces are copies nobody can reach, and the real dialogs are already gone
  await expect(page.locator('.leaving').first()).toBeAttached();
  await expect(page.locator('.leaving').first()).toHaveAttribute('aria-hidden', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.leaving, .leaving-backdrop')).toHaveCount(0, { timeout: 3000 });
  await expect(page.getByText('ערב סרט')).toHaveCount(0);
});

test('with less motion asked for, nothing is copied or moved', async ({ page, couple, client }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await client.ok(couple.noa.cookie, 'POST', `/spaces/${couple.spaceId}/events`, {
    title: 'ערב שקט',
    date: '2031-03-03',
    type: 'date',
  });
  await page.goto('/events');
  await page.getByText('ערב שקט').click();
  await page.getByRole('dialog').getByRole('button', { name: 'מחיקת האירוע' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /מחיקה|להעביר/ })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.leaving, .leaving-backdrop')).toHaveCount(0);
});
