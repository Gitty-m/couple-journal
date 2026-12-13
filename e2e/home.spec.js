import { day, expect, test } from './fixtures.js';

test('our space: the title, then the map, then the calendar, and a pin opens its memory', async ({
  page,
  couple,
  client,
}) => {
  await client.createMemoryWithPhoto(couple.noa, couple.spaceId, {
    title: 'טיול בצפון',
    latitude: 32.8,
    longitude: 35.5,
  });
  await client.createMemoryWithPhoto(couple.yoav, couple.spaceId, {
    title: 'סוף שבוע באילת',
    latitude: 29.55,
    longitude: 34.95,
  });
  await client.ok(couple.noa.cookie, 'POST', `/spaces/${couple.spaceId}/events`, {
    title: 'דייט',
    type: 'date',
    date: day(),
    yearly: false,
  });
  await page.goto('/');

  const title = page.getByRole('heading', { level: 1, name: 'המרחב שלנו' });
  const map = page.getByRole('region', { name: 'מפת החוויות' });
  const calendar = page.getByRole('heading', { name: 'לוח השנה שלנו' });
  await expect(page.getByText(/ביחד מאז 14 ביוני 2019/)).toBeVisible();
  await expect(map.getByText('2 חוויות על המפה')).toBeVisible();
  const tops = await Promise.all([title, map, calendar].map(async (part) => (await part.boundingBox()).y));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  await expect(page.locator('.calendar-block').getByText('דייט').first()).toBeVisible();

  await map.getByRole('button', { name: /^טיול בצפון/ }).click();
  await expect(page).toHaveURL(/\/memories\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'טיול בצפון' })).toBeVisible();
});

test('a memory from this day a year ago waits between the map and the calendar, and only on its day', async ({
  page,
  couple,
  client,
}) => {
  // Both are from 1 May 2025, as the client makes them
  await client.createMemory(couple.yoav, couple.spaceId, { title: 'בלי תמונה' });
  await client.createMemoryWithPhoto(couple.yoav, couple.spaceId, { title: 'טיול בצפון' });

  await page.clock.setFixedTime('2026-05-02T09:00:00Z');
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'מפת החוויות' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.today-strip')).toHaveCount(0);

  await page.clock.setFixedTime('2026-05-01T09:00:00Z');
  await page.reload();
  const strip = page.getByRole('link', { name: 'היום לפני שנה טיול בצפון' });
  await expect(strip).toBeVisible();
  const map = await page.getByRole('region', { name: 'מפת החוויות' }).boundingBox();
  const calendar = await page.locator('.calendar-block').boundingBox();
  const { y, height } = await strip.boundingBox();
  expect(y).toBeGreaterThanOrEqual(map.y + map.height);
  expect(y + height).toBeLessThanOrEqual(calendar.y);

  await strip.click();
  await expect(page.getByRole('heading', { level: 1, name: 'טיול בצפון' })).toBeVisible();
});
