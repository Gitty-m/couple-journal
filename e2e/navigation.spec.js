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

test("the community's links show where we are, and on a tablet a post fits the screen", async ({
  page,
  couple,
  client,
  onPhone,
}) => {
  test.skip(!onPhone, 'computers have these links in the sidebar');
  const memory = await client.createMemoryWithPhoto(couple.noa, couple.spaceId, { title: 'טיול' });
  const send = (path, body) => client.ok(couple.noa.cookie, 'PATCH', `/spaces/${couple.spaceId}${path}`, body);
  await send('/profile', { visibility: 'public' });
  await send(`/memories/${memory.id}/visibility`, { visibility: 'public' });

  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/privacy');
  const here = page.getByRole('navigation', { name: 'קהילה' }).locator('a.on');
  await expect(here).toHaveText(/מרכז הפרטיות/);
  await expect(here).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await page.setViewportSize({ width: 820, height: 1100 });
  await page.goto('/feed');
  const photo = page.locator('.post .carousel-track img').first();
  await expect(photo).toBeVisible();
  expect((await photo.boundingBox()).width).toBeLessThanOrEqual(640);
});
