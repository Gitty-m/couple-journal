import { fileURLToPath } from 'node:url';
import { expect, test } from './fixtures.js';

const photo = (name) => fileURLToPath(new URL(`fixtures/photos/${name}.jpg`, import.meta.url));
const PHOTOS = ['galilee-1', 'galilee-2', 'galilee-3', 'eilat-1', 'eilat-2', 'no-details'].map(photo);

test('six photos become two memories, and their photos show', async ({ page, couple, client }) => {
  // Nobody is in these photos. Without the models, recognition gives up at once and every moment is kept.
  await page.route('**/models/face-api/**', (route) => route.abort());
  await page.goto('/memories/import');
  await page.locator('input[type=file]').first().setInputFiles(PHOTOS);
  await expect(page.getByRole('heading', { name: 'נוספו 2 חוויות ליומן' })).toBeVisible({ timeout: 30_000 });

  await page.getByRole('link', { name: 'לראות ביומן' }).click();
  const cards = page.locator('.timeline .memory');
  await expect(cards).toHaveCount(2);
  for (const image of await cards.locator('img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  }
  const memories = await client.ok(couple.yoav.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
  expect(memories.map((m) => [m.date, m.photos.length])).toEqual([
    ['2026-05-20', 2],
    ['2026-05-08', 3],
  ]);
});

test('when there is no room left, the import says so and goes on with what was uploaded', async ({
  page,
  couple,
  client,
}) => {
  await page.route('**/models/face-api/**', (route) => route.abort());
  let sent = 0;
  await page.route('**/photos', (route) => {
    sent += 1;
    if (sent <= 2) return route.continue();
    const error = { message: 'נגמר המקום לתמונות ביומן הזה', details: { code: 'quota_exceeded' } };
    return route.fulfill({ status: 413, json: { error } });
  });
  await page.goto('/memories/import');
  await page.locator('input[type=file]').first().setInputFiles(PHOTOS);
  await expect(page.getByRole('heading', { name: '2 תמונות עלו מתוך 6' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('נגמר המקום לתמונות ביומן הזה');
  expect(sent).toBeLessThan(PHOTOS.length); // It stopped sending

  await page.getByRole('button', { name: 'להמשיך עם מה שעלה' }).click();
  await expect(page.getByRole('heading', { name: 'נוספה חוויה אחת ליומן' })).toBeVisible({ timeout: 30_000 });
  const [memory] = await client.ok(couple.yoav.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
  expect(memory.photos).toHaveLength(2);
});
