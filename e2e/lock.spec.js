import { expect, test } from './fixtures.js';

// The lock covers the journal, and leaves what is under it as it was. The page is hidden by saying so to it: a phone does
// it by itself when its gallery or its camera opens, or when the screen turns off.

const PIN = '2468';
const show = (page, state) =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', { value, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);

async function lockAtOnce(page) {
  await page.goto('/settings/device');
  const card = page.locator('#lock');
  await card.getByRole('button', { name: 'הפעלת נעילה בקוד' }).click();
  await card.getByLabel('קוד של 4 עד 8 ספרות').fill(PIN);
  await card.getByLabel('שוב את אותו הקוד').fill(PIN);
  await card.getByRole('button', { name: 'הפעלת הנעילה' }).click();
  await card.getByLabel('מתי ננעל כשחוזרים ליומן').selectOption({ label: 'מיד' });
}
const lockOf = (page) => page.getByRole('dialog', { name: 'היומן נעול' });
async function unlock(page) {
  await lockOf(page).getByLabel('קוד הנעילה').fill(PIN);
  await page.keyboard.press('Enter');
  await expect(lockOf(page)).toBeHidden();
}
const picture = 'server/test/fixtures/plain.jpg';

test('a form, a recording that runs and a photo being chosen are still there after the lock', async ({
  page,
  couple,
  client,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'only Chromium has a pretend microphone for tests');
  await lockAtOnce(page);
  await page.goto('/memories');
  await unlock(page); // A page that opens is locked
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  const form = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await form.getByLabel('מה עשיתם?').fill('ערב שירה');
  await form.getByRole('button', { name: 'הקלטה קולית' }).click();
  const stop = form.getByRole('button', { name: /^עצירה ושמירה/ });
  await expect(stop).toContainText('(0:01)');

  await show(page, 'hidden');
  await expect(lockOf(page)).toBeVisible();
  await expect(page).toHaveTitle('היומן נעול · יומן זוגי');
  await show(page, 'visible');
  // Nothing under the lock can be read, reached or opened: not by Escape, and not by the keyboard
  await expect(form).toBeHidden();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(lockOf(page)).toBeVisible();
  expect(await page.evaluate(() => document.elementFromPoint(50, 50).closest('dialog')?.className)).toBe('lock-layer');
  await unlock(page);
  await expect(page).not.toHaveTitle(/נעול/);
  await stop.click();
  await expect(form.locator('.media-list audio')).toHaveCount(1);

  // The gallery hides the page, and gives the photo while it's locked
  const chooser = page.waitForEvent('filechooser');
  await form.getByText('הוספת תמונות').click();
  const gallery = await chooser;
  await show(page, 'hidden');
  await gallery.setFiles(picture);
  await show(page, 'visible');
  await unlock(page);
  await form.getByRole('button', { name: 'שמירה', exact: true }).click();
  await expect(form).toBeHidden();
  const [saved] = await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
  expect(saved).toMatchObject({ title: 'ערב שירה', media: [{ kind: 'audio' }] });
  expect(saved.photos).toHaveLength(1);
});

test('a wrong code keeps it locked, and giving up says what would be lost before it signs out', async ({
  page,
  user,
}) => {
  expect(user.id).toBeTruthy();
  await lockAtOnce(page);
  await page.goto('/');
  await unlock(page);
  await page.locator('.calendar-block').getByRole('button', { name: '+ אירוע', exact: true }).first().click();
  await page.getByRole('dialog', { name: 'אירוע חדש' }).getByLabel('שם האירוע').fill('הפתעה');
  await show(page, 'hidden');
  await show(page, 'visible');
  await lockOf(page).getByLabel('קוד הנעילה').fill('1111');
  await page.keyboard.press('Enter');
  await expect(lockOf(page).getByRole('status')).toContainText('הקוד לא נכון');
  const forgot = lockOf(page).getByRole('button', { name: /^שכחתי את הקוד/ });
  await forgot.click();
  await expect(lockOf(page).getByRole('status')).toContainText('עוד לא נשמר ביומן');
  await forgot.click();
  await expect(page).toHaveURL(/\/login/);
  await expect(lockOf(page)).toHaveCount(0);
});

test('turning the lock off counts wrong codes as the lock does, and makes one wait', async ({ page, user }) => {
  expect(user.id).toBeTruthy();
  await page.goto('/settings/device');
  const card = page.locator('#lock');
  await card.getByRole('button', { name: 'הפעלת נעילה בקוד' }).click();
  await card.getByLabel('קוד של 4 עד 8 ספרות').fill('2468');
  await card.getByLabel('שוב את אותו הקוד').fill('2468');
  await card.getByRole('button', { name: 'הפעלת הנעילה' }).click();
  const code = card.getByLabel('כדי לכבות את הנעילה: הקוד');
  for (const left of [9, 8, 7, 6, 5]) {
    await code.fill('0000');
    await card.getByRole('button', { name: 'כיבוי הנעילה' }).click();
    await expect(card.getByText(`נשארו ${left} ניסיונות`)).toBeVisible();
  }
  await code.fill('2468'); // The right one too has to wait now
  await card.getByRole('button', { name: 'כיבוי הנעילה' }).click();
  await expect(card.getByText(/אפשר לנסות שוב בעוד \d+ שניות/)).toBeVisible();
});
