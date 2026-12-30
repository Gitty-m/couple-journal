import { expect, test } from './fixtures.js';

// "Back" (the browser's, or a swipe on an iPhone) closes what is open over the page, and only then leaves the page.
const addMemory = (page) => page.getByRole('button', { name: 'חוויה', exact: true }).first();
const form = (page) => page.getByRole('dialog', { name: 'חוויה חדשה' });
const unsaved = (page) => page.getByRole('alertdialog', { name: 'לצאת בלי לשמור?' });

/**
 * "Back" pressed the moment a dialog's own act leaves the page under it, before the dialog is gone: on a busy phone,
 * as Safari showed. What React does next waits a little (as it does there), and "back" comes as the page changes.
 */
async function backTheMomentItLeaves(page, path) {
  await page.addInitScript((leaving) => {
    const post = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (...args) {
      if (Date.now() < (window.slowUntil ?? 0)) setTimeout(() => post.apply(this, args), 60);
      else post.apply(this, args);
    };
    const replace = History.prototype.replaceState;
    History.prototype.replaceState = function (state, title, url) {
      replace.call(this, state, title, url);
      if (window.backSoon && url && new URL(url, location.href).pathname === leaving) {
        window.backSoon = false;
        window.slowUntil = Date.now() + 100;
        history.back();
      }
    };
  }, path);
  return () => page.evaluate(() => (window.backSoon = true));
}

test('"back" closes an open form, asks when something is written in it, and then leaves the page', async ({
  page,
  user,
}) => {
  expect(user.spaceId).toBeTruthy();
  await page.goto('/ideas');
  await page.goto('/events');
  await page.goto('/memories');
  await addMemory(page).click();
  await expect(form(page)).toBeVisible();
  await page.goBack();
  await expect(form(page)).toBeHidden();
  await expect(page).toHaveURL(/\/memories$/);

  await addMemory(page).click();
  await form(page).getByLabel('מה עשיתם?').fill('שקיעה');
  await page.goBack();
  await expect(unsaved(page)).toBeVisible();
  await page.getByRole('button', { name: 'להמשיך לערוך' }).click();
  await expect(form(page).getByLabel('מה עשיתם?')).toHaveValue('שקיעה');
  await page.goBack();
  await page.getByRole('button', { name: 'לצאת בלי לשמור' }).click();
  await expect(form(page)).toBeHidden();
  await expect(page).toHaveURL(/\/memories$/);

  await page.goBack();
  await expect(page).toHaveURL(/\/events$/);
});

test('a dialog that was closed leaves no step behind: "back" goes to the page before', async ({ page, user }) => {
  expect(user.spaceId).toBeTruthy();
  await page.goto('/events');
  await page.goto('/memories');
  for (let i = 0; i < 2; i++) {
    await addMemory(page).click();
    await form(page).getByRole('button', { name: 'סגירה' }).click();
    await expect(form(page)).toBeHidden();
  }
  await page.goBack();
  await expect(page).toHaveURL(/\/events$/);
});

test('"back" from a photo shown large stays in the memory, also inside the app', async ({ page, couple, client }) => {
  const { noa, spaceId } = couple;
  const { id } = await client.createMemoryWithPhoto(noa, spaceId, { title: 'גליל' });
  await page.goto('/memories');
  await page.getByRole('link', { name: /גליל/ }).first().click();
  await expect(page).toHaveURL(new RegExp(`/memories/${id}$`));
  await page
    .getByRole('button', { name: /הגדלת התמונה/ })
    .first()
    .click();
  const large = page.locator('dialog.lightbox');
  await expect(large).toBeVisible();
  await page.goBack();
  await expect(large).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/memories/${id}$`));
  await page.goBack();
  await expect(page).toHaveURL(/\/memories$/);
});

test('a memory deleted from its own page is not there on "back"', async ({ page, couple, client }) => {
  const { noa, spaceId } = couple;
  const { id } = await client.createMemory(noa, spaceId, { title: 'למחיקה' });
  await page.goto('/events');
  await page.goto(`/memories/${id}`);
  await page.getByRole('button', { name: 'עריכה' }).click();
  await page.getByRole('dialog', { name: 'עריכת חוויה' }).getByRole('button', { name: 'מחיקה', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'מחיקה' }).click();
  await expect(page).toHaveURL(/\/memories$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/events$/);
});

test('"back" the moment a memory is deleted from its page, before its dialog is gone, still leaves', async ({
  page,
  couple,
  client,
}) => {
  const { noa, spaceId } = couple;
  const { id } = await client.createMemory(noa, spaceId, { title: 'למחיקה' });
  const armBack = await backTheMomentItLeaves(page, '/memories');
  await page.goto('/events');
  await page.goto(`/memories/${id}`);
  await page.getByRole('button', { name: 'עריכה' }).click();
  await page.getByRole('dialog', { name: 'עריכת חוויה' }).getByRole('button', { name: 'מחיקה', exact: true }).click();
  await armBack();
  await page.getByRole('alertdialog').getByRole('button', { name: 'מחיקה' }).click();
  await expect(page).toHaveURL(/\/events$/);
});

test('"back" the moment a shared memory is taken back from its page, before its dialog is gone, still leaves', async ({
  page,
  couple,
  client,
}) => {
  const { noa, spaceId } = couple;
  const { id } = await client.createMemory(noa, spaceId, { title: 'רק שלי' });
  const armBack = await backTheMomentItLeaves(page, '/memories');
  await page.goto('/events');
  await page.goto(`/memories/${id}`);
  await page.getByRole('button', { name: 'עריכה' }).click();
  await page.getByRole('button', { name: 'להחזיר ליומן שלי בלבד' }).click();
  await armBack();
  await page.getByRole('alertdialog').getByRole('button', { name: 'להחזיר אליי' }).click();
  await expect(page).toHaveURL(/\/events$/);
});

test('after a dialog was closed, the next page and "back" from it are as if it never opened', async ({
  page,
  user,
}) => {
  expect(user.spaceId).toBeTruthy();
  await page.goto('/events');
  await page.goto('/memories');
  await addMemory(page).click();
  await form(page).getByRole('button', { name: 'סגירה' }).click();
  await page.getByRole('link', { name: 'בניית היומן מהתמונות' }).click();
  await expect(page).toHaveURL(/\/memories\/import$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/memories$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('החוויות');
  await page.goBack();
  await expect(page).toHaveURL(/\/events$/);
});
