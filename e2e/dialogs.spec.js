import { fileURLToPath } from 'node:url';
import { expect, test } from './fixtures.js';

const photo = fileURLToPath(new URL('fixtures/photos/galilee-1.jpg', import.meta.url));

const addMemory = (page) => page.getByRole('button', { name: 'חוויה', exact: true }).first();
const form = (page) => page.getByRole('dialog', { name: 'חוויה חדשה' });
const question = (page, name) => page.getByRole('alertdialog', { name });
const unsaved = (page) => question(page, 'לצאת בלי לשמור?');
/** Beside the card, where the page behind shows. */
const clickOutside = (page) => page.mouse.click(5, 5);

test('the focus goes into a dialog, stays there, and returns to what opened it', async ({ page, user }) => {
  expect(user.spaceId).toBeTruthy();
  await page.goto('/memories');
  await addMemory(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'חוויה חדשה' })).toBeFocused(); // Not a field: no keyboard on phones

  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    const outside = await page.evaluate(() => {
      const at = document.activeElement;
      return at !== document.body && !at.closest('dialog') && at.outerHTML.slice(0, 120);
    });
    expect(outside).toBe(false);
  }
  await page.keyboard.press('Escape');
  await expect(form(page)).toBeHidden();
  await expect(addMemory(page)).toBeFocused();
});

test('an untouched form closes at once, and one with something in it asks first', async ({ page, user }) => {
  expect(user.spaceId).toBeTruthy();
  await page.goto('/memories');
  await addMemory(page).click();
  await clickOutside(page);
  await expect(form(page)).toBeHidden();

  await addMemory(page).focus();
  await page.keyboard.press('Enter');
  const title = form(page).getByLabel('מה עשיתם?');
  await title.fill('שקיעה');
  await clickOutside(page);
  await expect(unsaved(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'להמשיך לערוך' })).toBeFocused();
  await page.keyboard.press('Escape'); // Closes the question only
  await expect(unsaved(page)).toBeHidden();
  await expect(title).toHaveValue('שקיעה');

  // However many times in a row: Chrome closes a dialog by itself on the second.
  for (let i = 0; i < 4; i++) await page.keyboard.press('Escape');
  // Chrome's own closing comes as a later event: let it arrive, so it doesn't find the form already emptied below
  await page.evaluate(() => new Promise((done) => setTimeout(done, 400)));
  await expect(title).toHaveValue('שקיעה');
  if (await unsaved(page).isVisible()) await page.getByRole('button', { name: 'להמשיך לערוך' }).click();

  await title.fill('');
  await form(page).getByRole('button', { name: 'סגירה' }).click(); // Back to how it was: nothing to lose
  await expect(form(page)).toBeHidden();

  await addMemory(page).focus();
  await page.keyboard.press('Enter');
  await title.fill('שקיעה');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'לצאת בלי לשמור' }).click();
  await expect(form(page)).toBeHidden();
  await expect(addMemory(page)).toBeFocused();
});

test('photos alone are worth asking about, and leaving the file picker empty-handed closes nothing', async ({
  page,
  user,
}) => {
  expect(user.spaceId).toBeTruthy();
  await page.goto('/memories');
  await addMemory(page).click();
  const files = form(page).locator('input[type=file][accept="image/*"]');
  await files.evaluate((input) => input.dispatchEvent(new Event('cancel', { bubbles: true })));
  await expect(form(page)).toBeVisible();
  await files.setInputFiles(photo);
  await page.keyboard.press('Escape');
  await expect(unsaved(page)).toBeVisible();
});

test('from one dialog to the next, and back to the button that opened the first', async ({ page, user }) => {
  expect(user.spaceId).toBeTruthy();
  await page.goto('/');
  const add = page.getByRole('button', { name: /הוספה|להוסיף/ }).first();
  await add.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'מה מוסיפים?' }).getByRole('button', { name: /רעיון/ }).click();
  await expect(page.getByRole('heading', { name: 'רעיון חדש' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(add).toBeFocused();
});

test('a dialog over a dialog: Escape closes the top one, and a message shows above both', async ({
  page,
  user,
  client,
}) => {
  const memory = await client.createMemory(user, user.spaceId, { title: 'פיקניק' });
  await page.goto(`/memories/${memory.id}`);
  await page.getByRole('button', { name: 'עריכה' }).click();
  const edit = page.getByRole('dialog', { name: 'עריכת חוויה' });
  const who = page.getByRole('dialog', { name: 'מי רואה את החוויה?' });
  await edit.getByRole('button', { name: 'מי רואה: רק אני' }).click();
  await expect(who).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(who).toBeHidden();
  await expect(edit).toBeVisible();

  await edit.getByRole('button', { name: 'מי רואה: רק אני' }).click();
  await who.getByRole('radio', { name: /קישור/ }).click();
  const toast = page.locator('.toast');
  await expect(toast).toBeVisible();
  const onTop = await toast.evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    // Nothing outside the open dialog answers to elementFromPoint, so ask the browser what it draws on top.
    return el.matches(':popover-open') && width > 0 && left >= 0 && top + height <= window.innerHeight;
  });
  expect(onTop).toBe(true);
});

test('deleting asks in a dialog: the way back first, and nothing happens without a yes', async ({
  page,
  couple,
  client,
}) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'פיקניק' });
  await page.goto('/memories');
  await page.locator('.space-switch:visible').getByRole('button', { name: 'שלי' }).click();
  await page.getByRole('link', { name: /פיקניק/ }).click();
  await page.getByRole('button', { name: 'עריכה' }).click();
  const remove = page.getByRole('dialog', { name: 'עריכת חוויה' }).getByRole('button', { name: 'מחיקה' });
  await remove.click();
  const ask = question(page, 'להעביר לסל המחזור?');
  await expect(ask).toContainText('החוויה תימחק גם מהיומן הזוגי.');
  await expect(ask.getByRole('button', { name: 'ביטול' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(ask).toBeHidden();
  expect(await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/memories`)).toHaveLength(1);

  await remove.click();
  await ask.getByRole('button', { name: 'מחיקה' }).click();
  await expect(page).toHaveURL(/\/memories$/);
  expect(await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/memories`)).toEqual([]);
});

test('a story from the keyboard: space pauses, arrows move, and deleting asks above it', async ({
  page,
  user,
  client,
}) => {
  for (const text of ['ראשון', 'שני'])
    await client.ok(user.cookie, 'POST', `/spaces/${user.spaceId}/stories`, {
      kind: 'text',
      text,
      visibility: 'private',
    });
  await page.goto('/feed');
  const open = page.getByRole('button', { name: 'הסטורי שלי צפייה' });
  await open.focus();
  await page.keyboard.press('Enter');
  const viewer = page.getByRole('dialog', { name: /^הסטורי של/ });
  await page.keyboard.press(' ');
  await expect(viewer.getByRole('button', { name: 'המשך' })).toBeFocused();
  await expect(viewer).toContainText('ראשון');
  await page.keyboard.press('ArrowLeft');
  await expect(viewer).toContainText('שני');

  await viewer.getByRole('button', { name: 'מחיקת הסטורי' }).click();
  const ask = question(page, 'למחוק את הסטורי?');
  await expect(ask).toBeVisible();
  await page.keyboard.press('ArrowRight'); // Belongs to the question, not to the story behind it
  await expect(viewer).toContainText('שני');
  await ask.getByRole('button', { name: 'ביטול' }).click();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(open).toBeFocused();
});
