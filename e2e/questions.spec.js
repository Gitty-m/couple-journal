import { expect, test } from './fixtures.js';

test("the question of the day: the partner's answer opens only after I answer too", async ({
  page,
  couple,
  client,
}) => {
  const { yoav, spaceId } = couple;
  await client.ok(yoav.cookie, 'PUT', `/spaces/${spaceId}/questions/today`, { text: 'הים בערב' });
  await page.goto('/');
  const card = page.locator('.question-today');
  await expect(card.getByRole('heading', { name: 'שאלת היום' })).toBeVisible();
  await expect(card).toContainText('התשובה של יואב כבר כאן');
  await expect(card).not.toContainText('הים בערב');

  // One press opens the place to write, with the cursor in it
  await card.getByRole('button', { name: /לכתוב את התשובה שלי/ }).click();
  await expect(card.getByLabel('התשובה שלך')).toBeFocused();
  await page.keyboard.type('הקפה של הבוקר');
  await card.getByRole('button', { name: 'שליחה' }).click();
  await expect(card.getByText('הים בערב')).toBeVisible();
  await expect(card.getByText('הקפה של הבוקר')).toBeVisible();

  await card.getByRole('button', { name: /התשובה שלך.*הקפה של הבוקר/ }).click();
  await expect(card.getByLabel('התשובה שלך')).toBeFocused();
  await card.getByLabel('התשובה שלך').fill('הקפה, ואתה');
  await card.getByRole('button', { name: 'שמירה' }).click();
  await expect(card.getByText('הקפה, ואתה')).toBeVisible();

  await card.getByRole('button', { name: 'ימים קודמים' }).click();
  await expect(card.getByText('עוד אין ימים קודמים שענית בהם.')).toBeVisible();
});
