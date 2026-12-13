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

test('AI is offered only when there is one, starts off, and the choice is remembered and sent', async ({
  page,
  couple,
}) => {
  expect(couple.spaceId).toBeTruthy();
  const choice = page.getByRole('checkbox', { name: 'לתת ל־AI לכתוב כותרת ותיאור לכל רגע' });
  await page.goto('/memories/import');
  await expect(page.getByRole('button', { name: 'בחירת תמונות' })).toBeVisible();
  await expect(choice).toHaveCount(0); // The tests' server has no AI key

  // From here on it says it has one. Nothing is really sent: without a key the server doesn't ask.
  await page.route('**/api/auth/config', (route) =>
    route.fulfill({ json: { googleClientId: null, aiAvailable: true } }),
  );
  await page.route('**/models/face-api/**', (route) => route.abort());
  await page.reload();
  await expect(choice).not.toBeChecked();
  await expect(page.getByText('יישלחו לשירות Claude של Anthropic')).toBeVisible();

  const importPhotos = async () => {
    const plan = page.waitForRequest('**/photo-import/plan');
    await page.locator('input[type=file]').first().setInputFiles(PHOTOS.slice(0, 1));
    return (await plan).postDataJSON().useAi;
  };
  expect(await importPhotos()).toBe(false);
  await expect(page.getByRole('heading', { name: 'נוספה חוויה אחת ליומן' })).toBeVisible({ timeout: 30_000 });

  await page.reload();
  await choice.check();
  await page.reload();
  await expect(choice).toBeChecked();
  expect(await importPhotos()).toBe(true);
});
