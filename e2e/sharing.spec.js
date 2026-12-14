import { expect, test } from './fixtures.js';

test('a memory made public opens for anyone, and a private one for nobody', async ({ page, user, client, openAs }) => {
  const shared = await client.createMemory(user, user.spaceId, { title: 'החתונה של דנה' });
  const secret = await client.createMemory(user, user.spaceId, { title: 'רק שלי' });

  await page.goto(`/m/${shared.id}`);
  await page.getByRole('button', { name: 'מי רואה: פרטי' }).click();
  await page.getByRole('radio', { name: /^ציבורי/ }).click();
  // The profile is still private, so it asks first, and says what will show.
  const goPublic = page.getByRole('button', { name: 'להפוך את הפרופיל לציבורי' });
  await expect(page.getByText('כל השאר נשאר פרטי.')).toBeVisible();
  await expect(goPublic).toBeEnabled();
  await goPublic.click();
  await expect(goPublic).toBeHidden();
  await expect(page.getByRole('button', { name: 'מי רואה: ציבורי' })).toBeVisible(); // Saved

  const visitor = await openAs();
  await visitor.goto(`/m/${shared.id}`);
  await expect(visitor.getByText('החתונה של דנה')).toBeVisible();
  await expect(visitor).toHaveTitle('החתונה של דנה · יומן זוגי');
  await visitor.getByRole('link', { name: 'הצטרפות בחינם' }).click();
  await expect(visitor).toHaveURL(/\/register/);
  await expect(visitor).toHaveTitle('יומן זוגי');
  await visitor.goto(`/m/${secret.id}`);
  await expect(visitor.getByRole('heading', { name: 'החוויה לא נמצאה' })).toBeVisible();
  await expect(visitor.getByText('רק שלי')).toBeHidden();
});
