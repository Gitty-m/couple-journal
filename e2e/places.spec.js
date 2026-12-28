import { day, expect, test } from './fixtures.js';

test('places we visited: the globe, the passport, and the memories of a place', async ({
  page,
  couple,
  client,
}, testInfo) => {
  const { noa, spaceId } = couple;
  await client.createMemoryWithPhoto(noa, spaceId, { title: 'שקיעה בנמל', latitude: 32.05, longitude: 34.75 });
  const paris = await client.createMemoryWithPhoto(noa, spaceId, {
    title: 'קרואסון בבוקר',
    latitude: 48.86,
    longitude: 2.35,
  });
  await client.createMemory(noa, spaceId, { title: 'ערב בבית' }); // Nowhere on the globe
  await page.goto('/places');

  await expect(page.getByRole('heading', { level: 1, name: 'מקומות שביקרתם' })).toBeVisible();
  // Firefox on the CI machine has no graphics card and can't always draw WebGL. There the globe gives its place to a
  // sentence, as the app does in any such browser, and the passport still has every place.
  const drawn = page.getByRole('img', { name: /גלובוס/ });
  const globe = testInfo.project.name.startsWith('firefox')
    ? drawn.or(page.getByText('הדפדפן הזה לא מצליח להציג את הגלובוס'))
    : drawn;
  await expect(globe).toBeVisible();
  await expect(page.locator('dl div').filter({ hasText: 'מקומות' }).locator('dd')).toHaveText('2');

  const stamps = page.locator('.stamps').getByRole('button');
  await expect(stamps).toHaveCount(2);
  const stamp = stamps.filter({ hasText: 'קרואסון בבוקר' });
  await stamp.click();
  await expect(stamp).toHaveAttribute('aria-pressed', 'true');

  // Beside the globe, also on a phone, where the stamps are further down
  const memory = page.getByRole('region', { name: /^החוויות ב/ }).getByRole('link', { name: /קרואסון בבוקר/ });
  await expect(memory).toBeInViewport();
  await expect(globe).toBeInViewport();
  await memory.click();
  await expect(page).toHaveURL(new RegExp(`/memories/${paris.id}$`));
});

test('the tour goes through the hops in the order they happened, and can be stopped', async ({
  page,
  couple,
  client,
}) => {
  const { noa, spaceId } = couple;
  const places = [
    { title: 'שקיעה בנמל', date: day(-30), latitude: 32.05, longitude: 34.75 },
    { title: 'קרואסון בבוקר', date: day(-20), latitude: 48.86, longitude: 2.35 },
    { title: 'פיצה ברומא', date: day(-10), latitude: 41.9, longitude: 12.5 },
  ];
  for (const place of places) await client.createMemoryWithPhoto(noa, spaceId, place);
  await page.goto('/places');

  await page.getByRole('button', { name: 'לצאת למסע' }).click();
  const now = page.getByRole('region', { name: 'עכשיו במסע' });
  await expect(now.getByRole('link', { name: /קרואסון בבוקר/ })).toBeVisible();
  await expect(now.getByRole('link', { name: /פיצה ברומא/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'עצירה' }).click();
  await expect(now).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'לצאת למסע' })).toBeVisible();
});

test('with no places yet, the passport is empty and leads to the photos', async ({ page, couple, client }) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'ערב בבית' });
  await page.goto('/places');
  await expect(page.getByText(/הדרכון עוד ריק/)).toBeVisible();
  await page.getByRole('link', { name: 'ייבוא תמונות' }).click();
  await expect(page).toHaveURL(/\/memories\/import$/);
});

test('places written in memories, with no photo that has a location, are listed and open their memories', async ({
  page,
  couple,
  client,
}) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'פלאפל', place: 'חיפה' });
  await client.createMemory(couple.noa, couple.spaceId, { title: 'שחייה בבת גלים', place: 'חיפה' });
  await page.goto('/places');
  await expect(page.getByText(/הדרכון עוד ריק/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'הגלובוס מחכה לתמונה הראשונה עם מיקום' })).toBeVisible();
  await page.getByRole('link', { name: 'חיפה' }).click();
  await expect(page).toHaveURL(/\/memories\?place=/);
  await expect(page.getByRole('link', { name: /פלאפל/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /שחייה בבת גלים/ })).toBeVisible();
});

test('when the globe can not be loaded, every place is still there and opens its memories', async ({
  page,
  couple,
  client,
}) => {
  const { noa, spaceId } = couple;
  const { id } = await client.uploadPhoto(noa, spaceId, { latitude: 48.86, longitude: 2.35 });
  await client.createMemory(noa, spaceId, { title: 'קרואסון', place: 'פריז', photoIds: [id] });
  await page.route(/\/assets\/Journey-.*\.js/, (route) => route.abort());
  await page.goto('/places');
  await expect(page.getByText('הגלובוס לא נטען')).toBeVisible();
  await page.getByRole('link', { name: 'פריז' }).click();
  await expect(page.locator('.timeline')).toContainText('קרואסון');
});
