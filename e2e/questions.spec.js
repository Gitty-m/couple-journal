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
  await expect(card).toContainText('יואב כבר ענה/תה');
  await expect(card).not.toContainText('הים בערב');

  await card.getByLabel('התשובה שלך').fill('הקפה של הבוקר');
  await card.getByRole('button', { name: 'שליחה' }).click();
  await expect(card.getByText('הים בערב')).toBeVisible();
  await expect(card.getByText('הקפה של הבוקר')).toBeVisible();

  await card.getByRole('button', { name: 'עריכת התשובה שלי' }).click();
  await card.getByLabel('התשובה שלך').fill('הקפה, ואתה');
  await card.getByRole('button', { name: 'שמירה' }).click();
  await expect(card.getByText('הקפה, ואתה')).toBeVisible();

  await card.getByRole('button', { name: 'ימים קודמים' }).click();
  await expect(card.getByText('עוד אין ימים קודמים שענית בהם.')).toBeVisible();
});
