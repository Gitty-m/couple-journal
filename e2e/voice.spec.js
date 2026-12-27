import { expect, test } from './fixtures.js';

const openNew = (page) => page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
const memoriesOf = (client, { noa, spaceId }) => client.ok(noa.cookie, 'GET', `/spaces/${spaceId}/memories`);
const sound = {
  name: 'voice.mp3',
  mimeType: 'audio/mpeg',
  buffer: Buffer.concat([Buffer.from('ID3'), Buffer.alloc(400, 1)]),
};

function formOf(page, name = 'חוויה חדשה') {
  const dialog = page.getByRole('dialog', { name });
  return {
    dialog,
    title: dialog.getByLabel('מה עשיתם?'),
    text: dialog.getByLabel('כמה מילים לזכור'),
    recordings: dialog.locator('.media-list audio'),
    pick: dialog.getByLabel('סרטון או הקלטה מהמכשיר'),
    save: dialog.getByRole('button', { name: 'שמירה', exact: true }),
    /** Until something was really recorded. Only Chromium has a pretend microphone for tests. */
    async record() {
      await dialog.getByRole('button', { name: 'הקלטה קולית' }).click();
      await expect(dialog.getByRole('button', { name: /^עצירה ושמירה/ })).toContainText('(0:01)', { timeout: 5000 });
    },
  };
}
const needsMicrophone = (browserName) =>
  test.skip(browserName !== 'chromium', 'only Chromium has a pretend microphone for tests');

test('"שמירה" while recording ends the recording, and saves the memory with it', async ({
  page,
  couple,
  client,
  browserName,
}) => {
  needsMicrophone(browserName);
  await page.goto('/memories');
  await openNew(page);
  const form = formOf(page);
  await form.title.fill('שיר ערש');
  await form.record();
  await form.save.click();
  await expect(form.dialog).toBeHidden();
  const [memory] = await memoriesOf(client, couple);
  expect(memory).toMatchObject({ title: 'שיר ערש', media: [{ kind: 'audio' }] });
});

test('leaving the form while recording asks first', async ({ page, couple, browserName }) => {
  needsMicrophone(browserName);
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/memories');
  await openNew(page);
  const form = formOf(page);
  await form.record();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'להמשיך לערוך' }).click();
  await form.dialog.getByRole('button', { name: /^עצירה ושמירה/ }).click();
  await expect(form.recordings).toHaveCount(1);
});

test('a recording comes back with the draft after a reload', async ({ page, couple, client }) => {
  await page.goto('/memories');
  await openNew(page);
  const form = formOf(page);
  await form.title.fill('טיוטה עם הקלטה');
  await form.pick.setInputFiles(sound);
  await expect(form.save).toBeEnabled();
  await expect(form.dialog.getByText(/הטיוטה שמורה במכשיר הזה/)).toBeVisible();

  await page.reload();
  await openNew(page);
  await expect(form.title).toHaveValue('טיוטה עם הקלטה');
  await expect(form.recordings).toHaveCount(1);
  await form.save.click();
  await expect(form.dialog).toBeHidden();
  const [memory] = await memoriesOf(client, couple);
  expect(memory.media).toHaveLength(1);
});

test('a recording that did not get to the server stays in the form, and is sent again', async ({
  page,
  couple,
  client,
}) => {
  await page.goto('/memories');
  await openNew(page);
  const form = formOf(page);
  await form.title.fill('בלי קליטה');
  await page.route('**/media', (route) => route.abort());
  await form.pick.setInputFiles(sound);
  await expect(form.dialog.getByText(/הקלטה אחת לא עלתה/)).toBeVisible();
  await expect(form.recordings).toHaveCount(1);
  // Saving says what would be left out
  await form.save.click();
  await page.getByRole('button', { name: 'לחזור לטופס' }).click();
  await page.unroute('**/media');
  await form.dialog.getByRole('button', { name: 'לא עלתה, לנסות שוב' }).click();
  await expect(form.dialog.getByText(/הקלטה אחת לא עלתה/)).toBeHidden();
  await form.save.click();
  await expect(form.dialog).toBeHidden();
  const [memory] = await memoriesOf(client, couple);
  expect(memory.media).toHaveLength(1);
});

test('both change the same memory: each recording stays, and "saved" is said only when it is', async ({
  page,
  couple,
  client,
}) => {
  const { noa, yoav, spaceId } = couple;
  const { id } = await client.createMemory(noa, spaceId, { title: 'פיקניק', text: 'היה נהדר' });
  const path = `/spaces/${spaceId}/memories/${id}`;
  const stored = () => client.ok(noa.cookie, 'GET', path);
  await page.goto(`/memories/${id}`);
  await page.getByRole('button', { name: 'עריכה' }).click();
  const form = formOf(page, 'עריכת חוויה');
  await form.pick.setInputFiles(sound);
  await expect(form.save).toBeEnabled();

  const upload = new FormData();
  upload.set('kind', 'audio');
  upload.set('file', new Blob([sound.buffer]), 'x');
  const theirs = await client.ok(yoav.cookie, 'POST', `/spaces/${spaceId}/media`, upload);
  await client.edit(yoav, path, { text: 'היה נהדר, גם לי', mediaIds: [theirs.id] });

  await form.save.click();
  const notice = form.dialog.getByRole('alert').filter({ hasText: 'מישהו שינה את זה' });
  await expect(notice).toContainText('עודכן גם בטופס: הטקסט, ההקלטות והסרטונים');
  await expect(form.recordings).toHaveCount(2);
  expect((await stored()).media.map((m) => m.id)).toEqual([theirs.id]);

  await form.save.click();
  await expect(form.dialog).toBeHidden();
  const memory = await stored();
  expect(memory.media).toHaveLength(2);
  expect(memory.text).toBe('היה נהדר, גם לי');
});

test('a video that is too large is refused at once, with the limit, and nothing is sent', async ({ page, couple }) => {
  expect(couple.spaceId).toBeTruthy();
  let sent = 0;
  await page.route('**/media', (route) => {
    sent += 1;
    return route.abort();
  });
  await page.goto('/memories');
  await openNew(page);
  const form = formOf(page);
  await expect(form.dialog.getByText('סרטון עד 100MB, הקלטה עד 20MB.')).toBeVisible();
  // As large as a video of two minutes, without making one
  await form.pick.evaluate((input) => {
    const file = new File(['x'], 'long.mp4', { type: 'video/mp4' });
    Object.defineProperty(file, 'size', { value: 105 * 1024 * 1024 });
    const files = [file];
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(form.dialog.getByText(/הסרטון גדול מדי: 105MB, ואפשר עד 100MB/)).toBeVisible();
  await expect(form.dialog.getByRole('button', { name: /לנסות שוב/ })).toHaveCount(0);
  expect(sent).toBe(0);
});
