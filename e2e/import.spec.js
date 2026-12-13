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
  expect(memories.map((m) => [m.date, m.photos.length])).toEqual([['2026-05-20', 2], ['2026-05-08', 3]]);
});
