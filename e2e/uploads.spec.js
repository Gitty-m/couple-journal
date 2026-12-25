import { fileURLToPath } from 'node:url';
import { expect, test } from './fixtures.js';

const photo = (name) => fileURLToPath(new URL(`fixtures/photos/${name}.jpg`, import.meta.url));
const PHOTOS = ['galilee-1', 'galilee-2', 'galilee-3', 'eilat-1', 'eilat-2', 'no-details'].map(photo);

const isUpload = (request) => request.method() === 'POST' && request.url().endsWith('/photos');

/** The uploads that reach the server from here on, by the id of the photo it answered with. */
/**
 * Every upload the server took (`count`), and the ids in the answers the page read (`ids`). An answer the page never
 * read (it was "lost") has no body left to read: the API's answers are `no-store`, so the browser doesn't keep them.
 */
function watchUploads(page) {
  const seen = { count: 0, ids: [] };
  page.on('response', (response) => {
    if (!isUpload(response.request()) || !response.ok()) return;
    seen.count += 1;
    response.json().then(
      ({ id }) => seen.ids.push(id),
      () => {},
    );
  });
  return seen;
}

async function newMemory(page) {
  await page.goto('/memories');
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await dialog.getByLabel('מה עשיתם?').fill('טיול');
  return { dialog, pick: (files) => dialog.locator('input[type=file][accept="image/*"]').setInputFiles(files) };
}

test.describe('a memory', () => {
  test('photos that did not get there are never left out without asking', async ({ page, couple, client }) => {
    let sent = 0;
    const broken = { status: 500, json: {} };
    await page.route('**/photos', (route) => ((sent += 1) === 1 ? route.continue() : route.fulfill(broken)));
    const { dialog, pick } = await newMemory(page);
    await pick(PHOTOS.slice(0, 2));
    await expect(dialog.getByText(/תמונה אחת לא עלתה/)).toBeVisible();
    await dialog.getByRole('button', { name: 'שמירה' }).click();
    const question = page.getByRole('alertdialog', { name: 'תמונה אחת לא עלתה. לשמור בלי זה?' });
    await question.getByRole('button', { name: 'לחזור לטופס' }).click();
    await expect(dialog).toBeVisible();
    expect(await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/memories`)).toEqual([]);

    await page.unroute('**/photos');
    await dialog.getByRole('button', { name: 'נכשל, לנסות שוב' }).click();
    await expect(dialog.getByText(/תמונה אחת לא עלתה/)).toBeHidden();
    await dialog.getByRole('button', { name: 'שמירה', exact: true }).click();
    await expect(dialog).toBeHidden();
    const [memory] = await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
    expect(memory.photos).toHaveLength(2);
  });

  test('an upload whose answer was lost is sent again by itself, and stored once', async ({ page, couple, client }) => {
    const uploads = watchUploads(page);
    // The photo gets to the server, and the connection drops before the answer comes back
    await page.addInitScript(() => {
      const send = window.fetch;
      window.loseAnswers = true;
      window.fetch = async (url, options) => {
        const answer = await send(url, options);
        if (window.loseAnswers && options?.method === 'POST' && url.endsWith('/photos')) throw new TypeError('lost');
        return answer;
      };
    });
    const { dialog, pick } = await newMemory(page);
    await pick(PHOTOS[0]);
    await expect(dialog.getByText(/כשהחיבור יחזור ננסה שוב לבד/)).toBeVisible();

    await page.evaluate(() => {
      window.loseAnswers = false;
      window.dispatchEvent(new Event('online'));
    });
    await expect(dialog.getByText(/לא עלתה/)).toBeHidden();
    await dialog.getByRole('button', { name: 'שמירה', exact: true }).click();
    await expect(dialog).toBeHidden();
    const [memory] = await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
    expect(uploads.count).toBeGreaterThan(1); // sent again after the lost answer
    expect(memory.photos).toHaveLength(1);
    expect(new Set(uploads.ids)).toEqual(new Set([memory.photos[0].id])); // and the server knew it was the same one
  });
});

test.describe('an import', () => {
  test.beforeEach(({ page }) => page.route('**/models/face-api/**', (route) => route.abort()));
  const pick = (page, files) => page.locator('input[type=file]').first().setInputFiles(files);

  /** The connection is lost for good after two photos. */
  async function cutOff(page) {
    let sent = 0;
    await page.route('**/photos', (route) => ((sent += 1) <= 2 ? route.continue() : route.abort()));
    await page.goto('/memories/import');
    await pick(page, PHOTOS);
    await expect(page.getByRole('heading', { name: '2 תמונות עלו מתוך 6' })).toBeVisible({ timeout: 20_000 });
  }

  test('cut off in the middle, it sends again only what is missing', async ({ page, couple, client }) => {
    await cutOff(page);
    await expect(page.getByRole('alert')).toHaveText('אין חיבור לשרת, בדקו את החיבור ונסו שוב');
    await expect(page.getByText(/^לא עלו:/)).toContainText('.jpg');

    await page.unroute('**/photos');
    const uploads = watchUploads(page);
    await page.getByRole('button', { name: 'לשלוח שוב את מה שחסר' }).click();
    await expect(page.getByRole('heading', { name: 'נוספו 2 חוויות ליומן' })).toBeVisible({ timeout: 30_000 });
    expect(uploads.count).toBe(4);
    const memories = await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
    expect(memories.map((m) => m.photos.length)).toEqual([2, 3]);
  });

  test('after a reload too, when the same photos are chosen again', async ({ page, couple, client }) => {
    await cutOff(page);
    await page.unroute('**/photos');
    await page.reload();
    await expect(page.getByText('2 תמונות עלו בייבוא הקודם, ועוד לא נכנסו ליומן.')).toBeVisible();
    const uploads = watchUploads(page);
    await pick(page, PHOTOS);
    await expect(page.getByRole('heading', { name: 'נוספו 2 חוויות ליומן' })).toBeVisible({ timeout: 30_000 });
    expect(uploads.count).toBe(4);
    const memories = await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
    expect(memories.map((m) => m.photos.length)).toEqual([2, 3]);

    await page.reload(); // Saved: nothing is left over
    await expect(page.getByRole('button', { name: 'בחירת תמונות' })).toBeVisible();
    await expect(page.getByText(/בייבוא הקודם/)).toBeHidden();
  });

  test('what was left over can be saved as it is, or deleted', async ({ page, couple, client }) => {
    await cutOff(page);
    await page.reload();
    await page.getByRole('button', { name: 'להמשיך איתן' }).click();
    await expect(page.getByRole('heading', { name: /^נוספ/ })).toBeVisible({ timeout: 30_000 });
    expect(await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/memories`)).not.toEqual([]);

    await page.unroute('**/photos');
    await cutOff(page);
    await page.reload();
    const dropped = page.waitForResponse((r) => r.url().endsWith('/photo-import') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'למחוק אותן' }).click();
    expect((await dropped).status()).toBeLessThan(300);
    await expect(page.getByText(/בייבוא הקודם/)).toBeHidden();
  });
});
