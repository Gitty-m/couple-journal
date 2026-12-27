import { expect, test } from './fixtures.js';

test('a memory made public opens for anyone, and a private one for nobody', async ({ page, user, client, openAs }) => {
  const shared = await client.createMemory(user, user.spaceId, { title: 'החתונה של דנה' });
  const secret = await client.createMemory(user, user.spaceId, { title: 'רק שלי' });

  await page.goto(`/m/${shared.id}`);
  await page.getByRole('button', { name: 'מי רואה: רק שנינו' }).click();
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

test('making everything private reaches the other journal too, and says so', async ({ page, couple, client }) => {
  const { noa, spaceId } = couple;
  const ours = await client.createMemory(noa, spaceId, { title: 'של שנינו' });
  const mine = await client.createMemory(noa, noa.spaceId, { title: 'רק שלי בקישור' });
  for (const [space, memory] of [
    [spaceId, ours],
    [noa.spaceId, mine],
  ])
    await client.ok(noa.cookie, 'PATCH', `/spaces/${space}/memories/${memory.id}/visibility`, { visibility: 'link' });
  await page.goto('/privacy');
  await expect(page.getByText('בשני היומנים, המשותף והאישי,')).toBeVisible();
  await page.getByRole('button', { name: 'להפוך הכול לפרטי' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'להפוך לפרטי' }).click();
  await expect(page.getByText('הכול פרטי עכשיו')).toBeVisible();
  for (const [space, memory] of [
    [spaceId, ours],
    [noa.spaceId, mine],
  ])
    expect((await client.ok(noa.cookie, 'GET', `/spaces/${space}/memories/${memory.id}`)).visibility).toBe('private');
});
