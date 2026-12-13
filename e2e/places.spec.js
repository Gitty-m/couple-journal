import { expect, test } from './fixtures.js';

test('places we visited: the globe, the passport, and the memories of a place', async ({ page, couple, client }) => {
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
  await expect(page.getByRole('img', { name: /גלובוס/ })).toBeVisible();
  await expect(page.locator('dl div').filter({ hasText: 'מקומות' }).locator('dd')).toHaveText('2');

  const stamps = page.locator('.stamps').getByRole('button');
  await expect(stamps).toHaveCount(2);
  const stamp = stamps.filter({ hasText: 'קרואסון בבוקר' });
  await stamp.click();
  await expect(stamp).toHaveAttribute('aria-pressed', 'true');

  // Beside the globe, also on a phone, where the stamps are further down
  const memory = page.getByRole('region', { name: /^החוויות ב/ }).getByRole('link', { name: /קרואסון בבוקר/ });
  await expect(memory).toBeInViewport();
  await expect(page.getByRole('img', { name: /גלובוס/ })).toBeInViewport();
  await memory.click();
  await expect(page).toHaveURL(new RegExp(`/memories/${paris.id}$`));
});

test('with no places yet, the passport is empty and leads to the photos', async ({ page, couple, client }) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'ערב בבית' });
  await page.goto('/places');
  await expect(page.getByText(/הדרכון עוד ריק/)).toBeVisible();
  await page.getByRole('link', { name: 'ייבוא תמונות' }).click();
  await expect(page).toHaveURL(/\/memories\/import$/);
});
