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
  ]) {
    await sidebar.getByRole('link', { name: link, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(tinted).toHaveCount(1);
    await expect(tinted).toContainText(area);
  }
  await expect(page.locator('nav.nav')).toBeHidden();

  // The community is one link here: its pages are at the top of its own screens.
  await expect(sidebar.getByRole('link', { name: 'התראות' })).toHaveCount(0);
  await page.locator('.community-nav').getByRole('link', { name: 'התראות' }).click();
  await expect(page).toHaveURL(/\/notifications$/);
  await expect(tinted).toContainText('קהילה');
});

test('search is a small magnifier, not a place of its own; the tab is named after the page opened', async ({
  page,
  user,
  onPhone,
}) => {
  expect(user.id).toBeTruthy();
  await page.goto('/');
  if (onPhone) {
    await page.locator('nav.nav').getByRole('link', { name: 'עוד' }).click();
    await page.getByRole('link', { name: /חיפוש/ }).click();
  } else {
    const sidebar = page.locator('.sidebar');
    await expect(sidebar.locator('.side-links').getByRole('link', { name: 'חיפוש' })).toHaveCount(0);
    await sidebar.getByRole('link', { name: 'חיפוש', exact: true }).click();
  }
  await expect(page).toHaveURL(/\/search$/);
  await expect(page).toHaveTitle('חיפוש · יומן זוגי');
  await page.goBack();
  await expect(page).not.toHaveURL(/\/search$/);
  await expect(page).not.toHaveTitle(/חיפוש/);
});

test('on a computer, a right click, a hold or the arrow lists the community under its link', async ({
  page,
  user,
  onPhone,
}) => {
  test.skip(onPhone, 'Phones have a menu above the bottom bar');
  expect(user.id).toBeTruthy();
  await page.goto('/');
  const sidebar = page.locator('.sidebar');
  const community = sidebar.getByRole('link', { name: 'קהילה', exact: true });
  const privacy = sidebar.getByRole('link', { name: 'מרכז הפרטיות' });

  await community.click({ button: 'right' });
  await expect(privacy).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await community.click({ button: 'right' });
  await expect(privacy).toHaveCount(0);

  await community.click({ delay: 700 });
  await expect(privacy).toBeVisible();
  await expect(page).toHaveURL(/\/$/); // Letting go isn't a click

  const arrow = sidebar.getByRole('button', { name: 'עמודי הקהילה' });
  await arrow.click();
  await expect(privacy).toHaveCount(0);
  await arrow.click(); // the arrow sits above the link: it opens the list and stays on the page
  await expect(privacy).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await arrow.click();
  await expect(privacy).toHaveCount(0);
  await community.click();
  await expect(page).toHaveURL(/\/feed$/);
});

test('on a phone, holding "קהילה" lists its pages above the bar', async ({ page, user, onPhone }) => {
  test.skip(!onPhone, 'Computers have the sidebar');
  expect(user.id).toBeTruthy();
  await page.goto('/');
  const community = page.locator('nav.nav').getByRole('link', { name: 'קהילה', exact: true });
  const menu = page.getByRole('group', { name: 'עמודי הקהילה' });

  await community.click({ delay: 700 });
  await expect(menu).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);

  await community.click({ delay: 700 });
  await page.getByRole('heading', { level: 1 }).click(); // Anywhere else
  await expect(menu).toHaveCount(0);

  await community.click({ delay: 700 });
  await menu.getByRole('link', { name: 'הפרופיל' }).click();
  await expect(page).toHaveURL(/\/(profile|u\/\w+)$/); // It leads on to the profile's own address
  await expect(menu).toHaveCount(0);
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
  await page.getByRole('link', { name: /^אירועים/ }).click();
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
  test.skip(!onPhone, 'a computer fits all of them');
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
