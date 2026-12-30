import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { day, expect, test } from './fixtures.js';

const photo = (name) => fileURLToPath(new URL(`fixtures/photos/${name}.jpg`, import.meta.url));

const card = (page, title) => page.locator('.timeline .memory', { hasText: title });

test('a memory is written, changed, and shared with the partner', async ({ page, couple, client }) => {
  await page.goto('/memories');
  await page.locator('.space-switch:visible').getByRole('button', { name: 'שלי' }).click();
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  let dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await dialog.getByLabel('מה עשיתם?').fill('שקיעה בחוף');
  await dialog.getByLabel('מתי?').fill('2026-05-01');
  await dialog.getByLabel('כמה מילים לזכור').fill('היה רוח, ונשארנו עד הסוף.');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(card(page, 'שקיעה בחוף')).toBeVisible();
  expect(await client.ok(couple.yoav.cookie, 'GET', `/spaces/${couple.spaceId}/memories`)).toEqual([]);

  await page.getByRole('link', { name: /שקיעה בחוף/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'שקיעה בחוף' })).toBeVisible();
  await page.getByRole('button', { name: 'עריכה' }).click();
  dialog = page.getByRole('dialog', { name: 'עריכת חוויה' });
  await dialog.getByLabel('איפה?').fill('בית ינאי');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  const story = page.locator('.memory-view');
  await expect(story).toContainText('בית ינאי');

  await page.getByRole('button', { name: 'עריכה' }).click();
  await dialog.getByRole('button', { name: /שיתוף|לשתף/ }).click();
  await expect(story).toContainText('משותף');
  const shared = await client.ok(couple.yoav.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
  expect(shared.map((m) => m.title)).toEqual(['שקיעה בחוף']);
});

test('memories are read one after the other, and going back returns to the same place in the list', async ({
  page,
  couple,
  client,
}) => {
  for (let i = 1; i <= 18; i++) {
    const date = `2025-01-${String(i).padStart(2, '0')}`;
    await client.createMemory(couple.noa, couple.spaceId, { title: `יום ${i}`, date, text: 'היה טוב. '.repeat(30) });
  }
  const title = (name) => page.getByRole('heading', { level: 1, name, exact: true });
  await page.goto('/memories');
  await page.getByRole('link', { name: /יום 2(?!\d)/ }).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(200);

  await page.getByRole('link', { name: /יום 2(?!\d)/ }).click();
  await expect(title('יום 2')).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole('link', { name: 'הבאה' }).click();
  await expect(title('יום 1')).toBeVisible();
  await expect(page.getByRole('link', { name: 'הבאה' })).toBeHidden(); // The oldest one
  await page.getByRole('link', { name: 'הקודמת' }).click();
  await expect(title('יום 2')).toBeVisible();

  await page.goBack();
  await expect(card(page, 'יום 18')).toBeAttached();
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(5);
});

test("a photo opens large; a deleted memory leads to the list, and one from my journal isn't in ours", async ({
  page,
  couple,
  client,
}) => {
  const memory = await client.createMemoryWithPhoto(couple.noa, couple.spaceId, { title: 'טיול' });
  const mine = await client.createMemory(couple.noa, couple.noa.spaceId, { title: 'רק שלי' });
  await page.goto(`/memories/${memory.id}`);
  await page.getByRole('button', { name: 'הגדלת התמונה (1 מתוך 1)' }).click();
  await expect(page.getByRole('dialog', { name: 'טיול' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'עריכה' }).click();
  await page.getByRole('dialog', { name: 'עריכת חוויה' }).getByRole('button', { name: 'מחיקה' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'מחיקה' }).click();
  await expect(page).toHaveURL(/\/memories$/);

  const journal = (name) => page.locator('.space-switch:visible').getByRole('button', { name });
  await journal('שלי').click();
  await page.getByRole('link', { name: /רק שלי/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'רק שלי' })).toBeVisible();
  await journal('שלנו').click();
  await expect(page).toHaveURL(/\/memories$/);
  await page.goto(`/memories/${mine.id}`);
  await expect(page.getByText('החוויה לא נמצאה')).toBeVisible();
});

test('a memory is written with its photos: their date, the cover, and one taken out later', async ({
  page,
  couple,
  client,
}) => {
  const saved = async () => (await client.ok(couple.yoav.cookie, 'GET', `/spaces/${couple.spaceId}/memories`))[0];
  await page.route('**/photos/*/place', (route) => route.fulfill({ json: { place: 'צפת' } }));
  await page.goto('/memories');
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  let dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await dialog.getByLabel('מה עשיתם?').fill('טיול בגליל');
  await dialog
    .locator('input[type=file][accept="image/*"]')
    .setInputFiles(['galilee-1', 'galilee-2', 'galilee-3'].map(photo));
  const photos = dialog.getByRole('list', { name: 'התמונות של החוויה' }).getByRole('listitem');
  await expect(photos).toHaveCount(3);
  await expect(dialog.getByLabel('מתי?')).toHaveValue('2026-05-08');
  await expect(dialog.getByText('צולם בצפת.')).toBeVisible();
  await dialog.getByRole('button', { name: 'להשתמש' }).click();
  await expect(dialog.getByLabel('איפה?')).toHaveValue('צפת');
  await dialog
    .getByRole('button', { name: /להפוך את תמונה \d+ לשער/ })
    .last()
    .click();
  await dialog.getByRole('button', { name: 'שמירה' }).click();

  await expect(card(page, 'טיול בגליל').locator('img')).toHaveCount(3);
  const memory = await saved();
  expect(memory).toMatchObject({ date: '2026-05-08', place: 'צפת' });
  // The last one was made the cover, so they're no longer in the order they were taken.
  const times = memory.photos.map((p) => p.takenAt);
  expect(times[0]).toBe([...times].sort().at(-1));

  await page.getByRole('link', { name: /טיול בגליל/ }).click();
  await page.getByRole('button', { name: 'עריכה' }).click();
  dialog = page.getByRole('dialog', { name: 'עריכת חוויה' });
  await dialog.getByRole('button', { name: 'הסרת תמונה 1' }).click();
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(page.getByRole('button', { name: /^הגדלת התמונה/ })).toHaveCount(2);
  expect((await saved()).photos.map((p) => p.id)).toEqual(memory.photos.slice(1).map((p) => p.id));
});

test('photos that fail can be tried again, a chosen date stays, and closing without saving leaves nothing', async ({
  page,
  couple,
}) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/memories');
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await dialog.getByLabel('מתי?').fill('2026-01-02');
  await page.route('**/photos', (route) => route.fulfill({ status: 500, json: {} }), { times: 1 });
  await dialog.locator('input[type=file][accept="image/*"]').setInputFiles([
    { name: 'eilat-1.jpg', mimeType: 'image/jpeg', buffer: await fs.readFile(photo('eilat-1')) },
    { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') },
  ]);
  await expect(dialog.getByText(/לא הצלחנו לפתוח תמונה אחת/)).toBeVisible();
  const retry = dialog.getByRole('button', { name: 'נכשל, לנסות שוב' });
  await expect(retry).toBeVisible();
  const uploaded = page.waitForResponse((r) => r.url().endsWith('/photos') && r.request().method() === 'POST');
  await retry.click();
  const { id, spaceId } = await (await uploaded).json();
  await expect(dialog.getByText('שער', { exact: true })).toBeVisible();
  await expect(dialog.getByLabel('מתי?')).toHaveValue('2026-01-02');

  const removed = page.waitForResponse((r) => r.url().endsWith(`/photos/${id}`) && r.request().method() === 'DELETE');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'לצאת בלי לשמור' }).click();
  expect((await removed).status()).toBe(204);
  expect((await page.request.get(`/api/spaces/${spaceId}/photos/${id}/file`)).status()).toBe(404);
});

test('a lost connection keeps the memories on screen, and the bar goes when it returns', async ({
  page,
  context,
  couple,
  client,
}) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'פיקניק' });
  await page.goto('/memories');
  await expect(card(page, 'פיקניק')).toBeVisible();

  const bar = page.getByText('אין חיבור. מוצג מה שנטען קודם.');
  await context.setOffline(true);
  await page.route('**/api/**', (route) => route.abort()); // Firefox lets requests through even when "offline"
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // What coming back to the tab does
  await expect(bar).toBeVisible();
  await expect(card(page, 'פיקניק')).toBeVisible();

  await client.createMemory(couple.yoav, couple.spaceId, { title: 'נוסף בינתיים' });
  await page.unroute('**/api/**');
  await context.setOffline(false);
  await expect(card(page, 'נוסף בינתיים')).toBeVisible();
  await expect(bar).toBeHidden();
});

test('when there is no room left, the memory is saved with the photos that did fit', async ({
  page,
  couple,
  client,
}) => {
  let sent = 0;
  await page.route('**/photos', (route) => {
    sent += 1;
    if (sent === 1) return route.continue();
    const error = { message: 'נגמר המקום לתמונות ביומן הזה', details: { code: 'quota_exceeded' } };
    return route.fulfill({ status: 413, json: { error } });
  });
  await page.goto('/memories');
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await dialog.getByLabel('מה עשיתם?').fill('מה שנכנס');
  await dialog
    .locator('input[type=file][accept="image/*"]')
    .setInputFiles(['galilee-1', 'galilee-2', 'galilee-3', 'eilat-1', 'eilat-2', 'no-details'].map(photo));
  await expect(dialog.getByText('נגמר המקום לתמונות ביומן הזה. 5 תמונות לא צורפו.')).toBeVisible();
  await expect(dialog.getByRole('list', { name: 'התמונות של החוויה' }).getByRole('listitem')).toHaveCount(1);
  expect(sent).toBeLessThan(6); // It stopped sending
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(card(page, 'מה שנכנס').locator('img')).toHaveCount(1);
  expect((await client.ok(couple.yoav.cookie, 'GET', `/spaces/${couple.spaceId}/memories`))[0].photos).toHaveLength(1);
});

test('an idea to write from waits under the empty text, and another one on request', async ({ page, couple }) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/memories');
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  const words = dialog.getByLabel('כמה מילים לזכור');
  const idea = dialog.locator('.writing-prompt');
  await expect(words).toHaveAccessibleDescription(/^רעיון לכתיבה: .+\?/);
  const first = await idea.textContent();
  await idea.getByRole('button', { name: 'רעיון אחר' }).click();
  await expect(idea).not.toHaveText(first);
  await words.fill('היה רוח');
  await expect(idea).toHaveCount(0);
  await expect(words).not.toHaveAttribute('aria-describedby');
});

test('memories are chosen by year and place, and the choice stays in the address', async ({ page, couple, client }) => {
  const { noa, spaceId } = couple;
  await client.createMemory(noa, spaceId, { title: 'גליל בקיץ', date: '2025-08-01', place: 'גליל' });
  await client.createMemory(noa, spaceId, { title: 'גליל באביב', date: '2024-04-01', place: 'גליל' });
  await client.createMemory(noa, spaceId, { title: 'ים באילת', date: '2025-02-01', place: 'אילת' });
  await page.goto('/memories');
  await expect(page.locator('.timeline .memory')).toHaveCount(3);

  const filters = page.getByRole('group', { name: 'סינון החוויות' });
  await filters.getByLabel('שנה').selectOption('2025');
  await expect(page.locator('.timeline .memory')).toHaveCount(2);
  await filters.getByLabel('מקום').selectOption('גליל');
  await expect(page.locator('.timeline .memory')).toHaveCount(1);
  await expect(page.locator('.timeline')).toContainText('גליל בקיץ');
  await expect(page).toHaveURL(/year=2025/);
  await page.reload();
  await expect(page.locator('.timeline .memory')).toHaveCount(1);

  await filters.getByLabel('מקום').selectOption('אילת');
  await filters.getByLabel('שנה').selectOption('2024');
  await expect(page.getByText('אין חוויות שמתאימות לסינון.')).toBeVisible();
  await page.getByRole('button', { name: 'להציג את כל החוויות' }).click();
  await expect(page.locator('.timeline .memory')).toHaveCount(3);
  await expect(filters.getByRole('button', { name: 'ניקוי הסינון' })).toHaveCount(0);
});

test("a year's book: a cover with what the year came to, its memories in order, ready to print", async ({
  page,
  couple,
  client,
}) => {
  const { noa, spaceId } = couple;
  const photoIds = [(await client.uploadPhoto(noa, spaceId)).id];
  await client.createMemory(noa, spaceId, { title: 'קיץ בגליל', date: '2025-08-01', place: 'גליל', photoIds });
  await client.createMemory(noa, spaceId, { title: 'חורף באילת', date: '2025-01-15', place: 'אילת' });
  await client.createMemory(noa, spaceId, { title: 'שנה קודמת', date: '2024-05-01' });
  await page.goto('/memories');
  await page.getByRole('link', { name: 'ספר השנה' }).click();
  await expect(page).toHaveURL(/\/memories\/book$/);
  await expect(page.getByRole('heading', { level: 1, name: '2025' })).toBeVisible();
  const cover = page.locator('.book-cover');
  await expect(cover).toContainText('נועה');
  await expect(cover.locator('dd')).toHaveText(['2', '1', '2', '2']);
  await expect(page.locator('.book-memory h2')).toHaveText([/חורף באילת/, /קיץ בגליל/]);
  await expect(page.locator('.book-memory img')).toHaveCount(1);

  await page.evaluate(() => {
    window.printed = 0;
    window.print = () => (window.printed += 1);
  });
  await page.getByRole('button', { name: 'הדפסה או שמירה כ־PDF' }).click();
  expect(await page.evaluate(() => window.printed)).toBe(1);

  await page.getByLabel('שנה').selectOption('2024');
  await expect(page.getByRole('heading', { level: 1, name: '2024' })).toBeVisible();
  await expect(page.locator('.book-memory h2')).toHaveText([/שנה קודמת/]);
});

test("a year's cover writes nothing on its photos, however many there are", async ({ page, couple, client }) => {
  const { noa, spaceId } = couple;
  await page.goto('/memories/book');
  for (let count = 1; count <= 5; count += 1) {
    const photoIds = [(await client.uploadPhoto(noa, spaceId)).id];
    await client.createMemory(noa, spaceId, { title: `תמונה ${count}`, date: `2025-0${count}-01`, photoIds });
    await page.reload();
    const photos = page.locator('.book-cover-photos img');
    await expect(photos).toHaveCount(count);
    const cover = await page.locator('.book-cover').boundingBox();
    const words = await page.locator('.book-cover-words').boundingBox();
    let shown = 0;
    for (const photo of await photos.all()) {
      const box = await photo.boundingBox();
      const apart = box.y + box.height <= words.y + 1 || box.x >= words.x + words.width - 1;
      expect(apart || box.x + box.width <= words.x + 1).toBe(true);
      shown += box.width * box.height;
    }
    expect(shown / (cover.width * cover.height)).toBeGreaterThan(0.4);
  }
});

test('a voice recording and a video go into a memory, and play on its page', async ({ page, couple }) => {
  expect(couple.spaceId).toBeTruthy();
  const sound = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(400, 1)]);
  const film = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypisom'), Buffer.alloc(400, 1)]);
  await page.goto('/memories');
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await dialog.getByLabel('מה עשיתם?').fill('ערב שירה');
  const pick = dialog.getByLabel('סרטון או הקלטה מהמכשיר');
  await pick.setInputFiles({ name: 'voice.mp3', mimeType: 'audio/mpeg', buffer: sound });
  await expect(dialog.locator('.media-list audio')).toHaveCount(1);
  await pick.setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: film });
  await expect(dialog.locator('.media-list video')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'הסרת הסרטון' }).click();
  await expect(dialog.locator('.media-list video')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'שמירה' }).click();

  await page.getByRole('link', { name: /ערב שירה/ }).click();
  const voice = page.locator('.memory-view audio');
  await expect(voice).toHaveCount(1);
  await expect(voice).toHaveAccessibleName('הקלטה 1');
  expect(await voice.getAttribute('src')).toMatch(/\/api\/spaces\/[^/]+\/media\/[^/]+\/file$/);
});

test('in the couple journal the two of them comment on a private memory, on its own page', async ({
  page,
  couple,
  client,
}) => {
  const { noa, yoav, spaceId } = couple;
  const memory = await client.createMemory(noa, spaceId, { title: 'רק שלנו' });
  await client.ok(yoav.cookie, 'POST', `/spaces/${spaceId}/comments`, { memoryId: memory.id, text: 'איזה ערב' });
  await page.goto(`/memories/${memory.id}`);
  await expect(page.getByText('איזה ערב')).toBeVisible();
  await page.getByRole('textbox', { name: 'תגובה', exact: true }).fill('נכון!');
  await page.getByRole('button', { name: 'שליחה', exact: true }).click();
  await expect(page.getByText('נכון!')).toBeVisible();
  // Each says who of the two wrote it
  await expect(page.locator('.comment', { hasText: 'איזה ערב' }).locator('.pn-name').first()).toHaveText('יואב');
  await expect(page.locator('.comment', { hasText: 'נכון!' }).locator('.pn-name').first()).toHaveText('נועה');
});

test('a voice note is recorded right in the form, and goes into the memory', async ({ page, couple, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium has a pretend microphone for tests');
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/memories');
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await dialog.getByLabel('מה עשיתם?').fill('שיר ערש');
  await dialog.getByRole('button', { name: 'הקלטה קולית' }).click();
  const stop = dialog.getByRole('button', { name: /^עצירה ושמירה/ });
  await expect(stop).toBeVisible();
  await expect(stop).toContainText('(0:02)', { timeout: 5000 });
  await stop.click();
  await expect(dialog.locator('.media-list audio')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await page.getByRole('link', { name: /שיר ערש/ }).click();
  await expect(page.locator('.memory-view audio')).toHaveCount(1);
});

test('a long list builds a part at a time: the rest comes when scrolling near its end, or on the button', async ({
  page,
  couple,
  client,
}) => {
  await Promise.all(
    Array.from({ length: 45 }, (_, i) =>
      client.createMemory(couple.noa, couple.spaceId, { title: `ערב ${i + 1}`, date: day(-i - 1) }),
    ),
  );
  // A low window: in a tall one 40 short cards in columns already end near the screen, and the rest comes at once
  await page.setViewportSize({ width: page.viewportSize().width, height: 480 });
  await page.goto('/memories');
  const cards = page.locator('.timeline > *');
  await expect(cards).toHaveCount(40);
  await page.getByRole('button', { name: 'עוד חוויות (5)' }).scrollIntoViewIfNeeded();
  await expect(cards).toHaveCount(45);
  await expect(page.getByRole('button', { name: /עוד חוויות/ })).toHaveCount(0);
});

test('the year book is printed in light colors, whatever the screen shows', async ({ page, user, client }) => {
  await client.createMemory(user, user.spaceId, { title: 'שקיעה', date: '2025-05-01' });
  await page.addInitScript(() => localStorage.setItem('zugi_theme', 'dark'));
  await page.goto('/memories/book');
  await expect(page.locator('.book-year')).toBeVisible();
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(root).toHaveAttribute('data-theme', 'dark');
});

test('a search that finds very much shows a part of it at a time', async ({ page, user, client }) => {
  test.slow();
  for (let i = 0; i < 45; i += 5)
    await Promise.all(
      [0, 1, 2, 3, 4].map((n) => client.createMemory(user, user.spaceId, { title: `יום מספר ${i + n}` })),
    );
  await page.goto('/search?q=יום');
  await expect(page.getByText('נמצאו: 45 תוצאות')).toBeVisible();
  const cards = page.locator('.timeline .memory-open');
  await expect(cards).toHaveCount(40);
  await page.getByRole('button', { name: 'עוד חוויות (5)' }).click();
  await expect(cards).toHaveCount(45);
});
