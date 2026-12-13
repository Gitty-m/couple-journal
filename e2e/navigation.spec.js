import { expect, test } from './fixtures.js';

test('on a computer the sidebar leads to both areas, and tints the one we are in', async ({ page, user, onPhone }) => {
  test.skip(onPhone, 'Phones have the bottom bar');
  expect(user.id).toBeTruthy();
  await page.goto('/');
  const sidebar = page.locator('.sidebar');
  const tinted = sidebar.locator('.side-area.here');
  for (const [link, url, area] of [
    ['חוויות', '/memories', 'המרחב שלנו'],
    ['אירועים', '/events', 'המרחב שלנו'],
    ['רעיונות', '/ideas', 'המרחב שלנו'],
    ['קהילה', '/feed', 'קהילה'],
    ['התראות', '/notifications', 'קהילה'],
    ['מרכז הפרטיות', '/privacy', 'קהילה'],
  ]) {
    await sidebar.getByRole('link', { name: link, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(tinted).toHaveCount(1);
    await expect(tinted).toContainText(area);
  }
  await expect(page.locator('nav.nav')).toBeHidden();
});

test('on a phone the bottom bar leads everywhere, and the community has links of its own', async ({
  page,
  user,
  onPhone,
}) => {
  test.skip(!onPhone, 'Computers have the sidebar');
  expect(user.id).toBeTruthy();
  await page.goto('/');
  const bar = page.locator('nav.nav');
  const community = page.locator('.community-nav');
  await expect(page.locator('.sidebar')).toBeHidden();
  await expect(community).toBeHidden();

  await bar.getByRole('link', { name: 'חוויות' }).click();
  await expect(page).toHaveURL(/\/memories$/);
  await bar.getByRole('link', { name: 'קהילה' }).click();
  await expect(page).toHaveURL(/\/feed$/);
  await community.getByRole('link', { name: 'מרכז הפרטיות' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await bar.getByRole('link', { name: 'עוד' }).click();
  await page.getByRole('link', { name: /אירועים/ }).click();
  await expect(page).toHaveURL(/\/events$/);

  await bar.getByRole('button', { name: 'הוספה' }).click();
  await expect(page.getByRole('dialog', { name: 'מה מוסיפים?' })).toBeVisible();
});
