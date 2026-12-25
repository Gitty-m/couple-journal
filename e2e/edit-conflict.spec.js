import { fileURLToPath } from 'node:url';
import { day, expect, test } from './fixtures.js';

const photo = fileURLToPath(new URL('fixtures/photos/galilee-1.jpg', import.meta.url));

/** Noa has a shared memory's form open, and Yoav can change it in the meantime. */
async function openForm(page, { noa, yoav, spaceId }, client) {
  const { id } = await client.createMemory(noa, spaceId, { title: 'פיקניק', text: 'היה נהדר' });
  const path = `/spaces/${spaceId}/memories/${id}`;
  await page.goto(`/memories/${id}`);
  await page.getByRole('button', { name: 'עריכה' }).click();
  const dialog = page.getByRole('dialog', { name: 'עריכת חוויה' });
  return {
    dialog,
    title: dialog.getByLabel('מה עשיתם?'),
    text: dialog.getByLabel('כמה מילים לזכור'),
    place: dialog.getByLabel('איפה?'),
    notice: dialog.getByRole('alert').filter({ hasText: 'מישהו שינה את זה' }),
    save: () => dialog.getByRole('button', { name: 'שמירה', exact: true }).click(),
    yoavWrites: (change) => client.edit(yoav, path, change),
    stored: () => client.ok(noa.cookie, 'GET', path),
  };
}

test('both partners edit the same memory: the second is told, keeps the text, and chooses', async ({
  page,
  couple,
  client,
}) => {
  const form = await openForm(page, couple, client);
  await form.title.fill('פיקניק בפארק');
  await form.text.fill('כתבתי המון, וזה לא ילך לאיבוד');
  await form.yoavWrites({ title: 'פיקניק ביער', place: 'יער ירושלים' });
  await form.save();

  // Nothing was saved, what only Yoav changed came in, and what both changed is for her to decide
  await expect(form.notice).toBeFocused();
  await expect(form.notice).toContainText('עודכן גם בטופס: המקום');
  await expect(form.notice).toContainText('פיקניק ביער');
  await expect(form.place).toHaveValue('יער ירושלים');
  await expect(form.title).toHaveValue('פיקניק בפארק');
  await expect(form.text).toHaveValue('כתבתי המון, וזה לא ילך לאיבוד');
  expect(await form.stored()).toMatchObject({ title: 'פיקניק ביער', text: 'היה נהדר' });

  await form.dialog.getByRole('button', { name: 'להשתמש בזה מה עשיתם' }).click();
  await expect(form.title).toHaveValue('פיקניק ביער');
  await form.save();
  await expect(form.dialog).toBeHidden();
  expect(await form.stored()).toMatchObject({
    title: 'פיקניק ביער',
    place: 'יער ירושלים',
    text: 'כתבתי המון, וזה לא ילך לאיבוד',
  });
});

test('changed again while looking at the first change: told again, and still nothing is lost', async ({
  page,
  couple,
  client,
}) => {
  const form = await openForm(page, couple, client);
  await form.title.fill('השם שלי');
  await form.yoavWrites({ title: 'פעם ראשונה' });
  await form.save();
  await expect(form.notice).toContainText('פעם ראשונה');
  await form.yoavWrites({ title: 'פעם שנייה' });
  await form.save();
  await expect(form.notice).toContainText('פעם שנייה');
  await form.save(); // She keeps what she wrote
  await expect(form.dialog).toBeHidden();
  expect((await form.stored()).title).toBe('השם שלי');
});

test('photos added by both are all kept', async ({ page, couple, client }) => {
  const form = await openForm(page, couple, client);
  const photos = form.dialog.getByRole('list', { name: 'התמונות של החוויה' }).getByRole('listitem');
  await form.dialog.locator('input[type=file][accept="image/*"]').setInputFiles(photo);
  await expect(photos).toHaveCount(1);
  const theirs = await client.uploadPhoto(couple.yoav, couple.spaceId);
  await form.yoavWrites({ photoIds: [theirs.id] });
  await form.save();
  await expect(form.notice).toContainText('התמונות');
  await expect(photos).toHaveCount(2);
  await form.save();
  await expect(form.dialog).toBeHidden();
  const ids = (await form.stored()).photos.map((p) => p.id);
  expect(ids).toHaveLength(2);
  expect(ids).toContain(theirs.id);
});

test('an event too, and the chat asks before it moves one that was changed', async ({ page, couple, client }) => {
  const { noa, yoav, spaceId } = couple;
  const base = `/spaces/${spaceId}/events`;
  const event = await client.ok(noa.cookie, 'POST', base, { type: 'date', title: 'סרט', date: day(3) });
  const stored = async () => (await client.ok(noa.cookie, 'GET', base))[0];

  await page.goto('/events');
  await page.getByRole('button', { name: /סרט/ }).click();
  const dialog = page.getByRole('dialog', { name: 'עריכת אירוע' });
  await dialog.getByLabel('הערות (לא חובה)').fill('להזמין כרטיסים');
  await client.edit(yoav, `${base}/${event.id}`, { date: day(5) });
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(dialog.getByRole('alert').first()).toContainText('עודכן גם בטופס: התאריך');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(dialog).toBeHidden();
  expect(await stored()).toMatchObject({ date: day(5), notes: 'להזמין כרטיסים' });

  // The chat, with the event as it was shown a moment ago
  await page.goto('/');
  await expect(page.locator('.calendar-block').getByText('סרט').first()).toBeAttached();
  await client.edit(yoav, `${base}/${event.id}`, { title: 'סרט אחר' });
  const chat = page.getByRole('region', { name: 'הצ׳אט של היומן' });
  await chat.getByLabel('מה לעשות ביומן?').fill('תעביר את הסרט לעוד שבועיים');
  await chat.getByRole('button', { name: 'שליחה' }).click();
  await expect(chat.getByRole('log')).toContainText('האירוע השתנה בינתיים: "סרט אחר"');
  expect((await stored()).date).toBe(day(5));
  await chat.getByRole('button', { name: 'כן, להעביר' }).click();
  await expect.poll(async () => (await stored()).date).toBe(day(14));
});
