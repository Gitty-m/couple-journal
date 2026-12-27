import { fileURLToPath } from 'node:url';
import { expect, test } from './fixtures.js';

const photo = (name) => fileURLToPath(new URL(`fixtures/photos/${name}.jpg`, import.meta.url));

const formOf = (page, name = 'חוויה חדשה') => {
  const dialog = page.getByRole('dialog', { name });
  return {
    dialog,
    title: dialog.getByLabel('מה עשיתם?'),
    text: dialog.getByLabel('כמה מילים לזכור'),
    photos: dialog.getByRole('list', { name: 'התמונות של החוויה' }).getByRole('listitem'),
    button: (label) => dialog.getByRole('button', { name: label, exact: true }),
  };
};
const openNew = (page) => page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
const memoriesOf = (client, { noa, spaceId }) => client.ok(noa.cookie, 'GET', `/spaces/${spaceId}/memories`);
const onDevice = 'הטיוטה שמורה במכשיר הזה. ביומן היא תופיע אחרי שמירה.';

test('a reload in the middle of writing loses nothing: the words, the photo, and the way back to them', async ({
  page,
  couple,
  client,
}) => {
  await page.goto('/memories');
  await openNew(page);
  const form = formOf(page);
  await expect(form.dialog.getByText(onDevice)).toBeHidden(); // Nothing to keep yet
  await form.title.fill('שקיעה ב־Tel Aviv בשעה 19:30');
  await form.text.fill('התחלתי לכתוב');
  await form.dialog.locator('input[type=file][accept="image/*"]').setInputFiles(photo('galilee-1'));
  await expect(form.button('שמירה')).toBeEnabled();
  await expect(form.dialog.getByText(onDevice)).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: /חוויה שעוד לא נשמרה/ }).click();
  await expect(form.dialog.getByText(/ממשיכים מהטיוטה/)).toBeVisible();
  await expect(form.title).toHaveValue('שקיעה ב־Tel Aviv בשעה 19:30');
  await expect(form.text).toHaveValue('התחלתי לכתוב');
  await expect(form.photos).toHaveCount(1);
  await expect.poll(() => form.photos.locator('img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(1); // It shows
  expect(await memoriesOf(client, couple)).toEqual([]);

  await form.button('שמירה').click();
  await expect(form.dialog).toBeHidden();
  const [memory] = await memoriesOf(client, couple);
  expect(memory).toMatchObject({ title: 'שקיעה ב־Tel Aviv בשעה 19:30', text: 'התחלתי לכתוב' });
  expect(memory.photos).toHaveLength(1);
  await expect(page.getByText('חוויה שעוד לא נשמרה')).toBeHidden();
  await openNew(page);
  await expect(form.title).toHaveValue('');
});

test('leaving on purpose, or starting over, erases the draft', async ({ page, couple }) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/memories');
  const form = formOf(page);
  await openNew(page);
  await form.title.fill('משהו');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'לצאת בלי לשמור' }).click();
  await openNew(page);
  await expect(form.title).toHaveValue('');

  await form.title.fill('משהו אחר');
  await page.reload();
  await openNew(page);
  await expect(form.title).toHaveValue('משהו אחר');
  await form.button('להתחיל מחדש').click();
  await page.getByRole('button', { name: 'למחוק ולהתחיל מחדש' }).click();
  await expect(form.title).toHaveValue('');
  await page.reload();
  await expect(page.getByRole('button', { name: 'חוויה', exact: true }).first()).toBeVisible();
  await expect(page.getByText('חוויה שעוד לא נשמרה')).toBeHidden();
});

test('a second tab offers the draft, writes one of its own, and never runs over the first', async ({
  page,
  context,
  couple,
}) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/memories');
  await openNew(page);
  await formOf(page).title.fill('מהלשונית הראשונה');

  const second = await context.newPage();
  await second.goto('/memories');
  await openNew(second);
  const form = formOf(second);
  await expect(form.dialog.getByText(/יש כאן טיוטה.*מהלשונית הראשונה/)).toBeVisible();
  await expect(form.title).toHaveValue('');
  await form.title.fill('מהלשונית השנייה');
  await page.reload();
  await openNew(page);
  await expect(formOf(page).title).toHaveValue('מהלשונית הראשונה');
  await second.reload();
  await openNew(second);
  await expect(form.title).toHaveValue('מהלשונית השנייה');
});

test('with no connection the memory waits, says so, and is saved once when it returns', async ({
  page,
  couple,
  client,
}) => {
  // The first try gets to the server, and its answer never comes back
  await page.addInitScript(() => {
    const send = window.fetch;
    window.connection = 'ok';
    window.fetch = async (url, options) => {
      if (window.connection === 'gone') throw new TypeError('offline');
      const answer = await send(url, options);
      if (window.connection === 'lost' && options?.method === 'POST' && url.endsWith('/memories')) {
        window.connection = 'gone';
        throw new TypeError('lost');
      }
      return answer;
    };
  });
  await page.goto('/memories');
  const form = formOf(page);
  await openNew(page);
  await form.title.fill('נכתב ברכבת');
  await page.evaluate(() => {
    window.connection = 'lost';
  });
  await form.button('שמירה').click();
  await expect(form.dialog.getByText('אין חיבור, והחוויה עוד לא ביומן.')).toBeVisible();
  await expect(page.getByText('החוויה נשמרה')).toBeHidden();
  await form.text.fill('ועוד משפט בדרך');

  await page.evaluate(() => {
    window.connection = 'ok';
    window.dispatchEvent(new Event('online'));
  });
  await expect(form.dialog).toBeHidden({ timeout: 15_000 });
  await expect(page.getByText('החוויה נשמרה')).toBeVisible();
  const memories = await memoriesOf(client, couple);
  expect(memories).toHaveLength(1);
  expect(memories[0]).toMatchObject({ title: 'נכתב ברכבת', text: 'ועוד משפט בדרך' });
});

test('a device that refuses to keep a draft says so', async ({ page, couple, client }) => {
  await page.addInitScript(() => {
    const store = Storage.prototype.setItem;
    Storage.prototype.setItem = function setItem(key, value) {
      if (key.startsWith('zugi_own:')) throw new DOMException('full', 'QuotaExceededError');
      store.call(this, key, value);
    };
  });
  await page.goto('/memories');
  const form = formOf(page);
  await openNew(page);
  await form.title.fill('בלי מקום');
  await expect(form.dialog.getByRole('alert').filter({ hasText: 'אי אפשר לשמור טיוטה' })).toBeVisible();
  await form.button('שמירה').click();
  await expect(form.dialog).toBeHidden();
  expect(await memoriesOf(client, couple)).toHaveLength(1);
});

test('an edit that was left in the middle goes on, and still notices what the partner changed', async ({
  page,
  couple,
  client,
}) => {
  const { id } = await client.createMemory(couple.noa, couple.spaceId, { title: 'פיקניק' });
  const path = `/spaces/${couple.spaceId}/memories/${id}`;
  await page.goto(`/memories/${id}`);
  await page.getByRole('button', { name: 'עריכה' }).click();
  const form = formOf(page, 'עריכת חוויה');
  await form.text.fill('טקסט שלי');
  await page.reload();
  await client.edit(couple.yoav, path, { title: 'פיקניק ביער' });
  await page.goto('/memories');
  await page.getByRole('link', { name: /שינוי שעוד לא נשמר/ }).click();
  await page.getByRole('button', { name: 'עריכה' }).click();
  await expect(form.text).toHaveValue('טקסט שלי');
  await form.button('שמירה').click();
  await expect(form.dialog.getByRole('alert').first()).toContainText('עודכן גם בטופס: מה עשיתם');
  await form.button('שמירה').click();
  await expect(form.dialog).toBeHidden();
  const [memory] = await memoriesOf(client, couple);
  expect(memory).toMatchObject({ title: 'פיקניק ביער', text: 'טקסט שלי' });
});

test('signing out says that a draft will be lost, erases it, and the next person on this device finds none', async ({
  page,
  context,
  couple,
  signIn,
}) => {
  await page.goto('/memories');
  await openNew(page);
  await formOf(page).title.fill('סוד');
  await page.goto('/settings');
  const signOut = page.getByRole('button', { name: 'התנתקות', exact: true });
  await signOut.click();
  const question = page.getByRole('alertdialog', { name: 'להתנתק בלי לשמור?' });
  await question.getByRole('button', { name: 'להישאר' }).click();
  await expect(question).toBeHidden();
  await expect(page).toHaveURL(/settings/);
  await signOut.click();
  await question.getByRole('button', { name: 'להתנתק ולמחוק' }).click();
  await expect(page).toHaveURL(/login/);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('סוד');
  await signIn(context, couple.yoav);
  await page.goto('/memories');
  await expect(page.getByRole('button', { name: 'חוויה', exact: true }).first()).toBeVisible();
  await expect(page.getByText('חוויה שעוד לא נשמרה')).toBeHidden();
});
