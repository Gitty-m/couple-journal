import { fileURLToPath } from 'node:url';
import { expect, PASSWORD, test } from './fixtures.js';

const photo = fileURLToPath(new URL('fixtures/photos/galilee-1.jpg', import.meta.url));

/** Whether what has the focus shows it: on itself, on what covers its card, or on the label around it. */
const showsFocus = () => {
  const at = document.activeElement;
  const drawn = (style) =>
    (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none';
  return (
    drawn(getComputedStyle(at)) ||
    drawn(getComputedStyle(at, '::after')) ||
    drawn(getComputedStyle(at.closest('label, form') ?? at))
  );
};

/** Goes on with Tab until `target` has the focus, and makes sure that it could be seen all along the way. */
async function tabTo(page, target) {
  for (let presses = 0; presses < 80; presses++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => document.activeElement.outerHTML.slice(0, 120));
    if (!at.startsWith('<body')) expect(await page.evaluate(showsFocus), at).toBe(true);
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  throw new Error('Tab never reached it');
}

test('signing in, writing a memory with a photo, saving and a bookmark, with a keyboard only', async ({
  openAs,
  newUser,
  onPhone,
}) => {
  test.skip(onPhone, 'a keyboard goes with a computer');
  const { email } = await newUser('נועה', { partnerName: 'יואב', relationshipStart: '2020-01-01' });
  const page = await openAs();
  await page.goto('/login');

  await tabTo(page, page.getByLabel('אימייל'));
  await page.keyboard.type(email);
  await tabTo(page, page.getByLabel('סיסמה'));
  await page.keyboard.type('not-the-password');
  await page.keyboard.press('Enter');
  // In words, read out by itself, and the form is still there to correct
  await expect(page.getByRole('alert').filter({ hasText: 'סיסמה' })).toBeVisible();
  await page.getByLabel('סיסמה').focus();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'המרחב שלנו' })).toBeVisible();

  await tabTo(page, page.getByRole('button', { name: 'חוויה', exact: true }).first());
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  const add = dialog.getByRole('button', { name: 'הוספת תמונות' });
  // Already before Tab gets there: Chromium misses what opens in the moment that listening starts
  page.on('filechooser', (chooser) => chooser.setFiles(photo));
  await tabTo(page, add);
  await page.keyboard.press('Enter');
  await expect(dialog.getByText('שער')).toBeVisible();
  await expect(add).toBeFocused();
  await tabTo(page, dialog.getByLabel('מה עשיתם?'));
  await page.keyboard.type('שקיעה בכינרת');
  await tabTo(page, dialog.getByRole('button', { name: 'שמירה' }));
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();

  await page.goto('/memories');
  await tabTo(page, page.getByRole('link', { name: 'שקיעה בכינרת' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'שקיעה בכינרת' })).toBeVisible();
  const bookmark = page.getByRole('button', { name: 'סימנייה: שקיעה בכינרת' });
  await tabTo(page, bookmark);
  await page.keyboard.press('Space');
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
});

test("while a phone's keyboard is open, the button that saves can still be reached", async ({
  page,
  user,
  onPhone,
}) => {
  test.skip(!onPhone, 'computers have no keyboard on the screen');
  expect(user.spaceId).toBeTruthy();
  await page.goto('/memories');
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  const words = dialog.getByLabel('כמה מילים לזכור');
  await words.click();

  // No browser opens a keyboard in a test, so the page is told what it would be told then: less of it can be seen.
  const left = await page.evaluate(() => {
    const height = Math.round(window.innerHeight * 0.55);
    Object.defineProperty(window.visualViewport, 'height', { configurable: true, get: () => height });
    window.visualViewport.dispatchEvent(new Event('resize'));
    return height;
  });
  const bottomOf = async (locator) => {
    const box = await locator.boundingBox();
    return box.y + box.height;
  };
  expect(await bottomOf(dialog)).toBeLessThanOrEqual(left + 1);
  expect((await words.boundingBox()).y).toBeLessThan(left); // What is being written stays in sight
  const save = dialog.getByRole('button', { name: 'שמירה' });
  await save.scrollIntoViewIfNeeded();
  expect(await bottomOf(save)).toBeLessThanOrEqual(left);

  // Closed again, the dialog is as it was
  await page.evaluate(() => {
    delete window.visualViewport.height;
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  expect(await bottomOf(dialog)).toBeGreaterThan(left + 100);
});

const SCREENS = [
  '/',
  '/memories',
  '/places',
  '/events',
  '/ideas',
  '/couple',
  '/more',
  '/settings',
  '/settings/device',
  '/activity?list=saved',
  '/trash',
  '/feed',
  '/profile/edit',
  '/notifications',
  '/privacy',
  '/memories/import',
  '/problem',
  '/privacy-policy',
];

/** What can't be reached by scrolling down: wider than the page, or cut inside a button. */
const cutOff = () => {
  const width = document.documentElement.clientWidth;
  const label = (el) => (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40);
  const cut = [...document.querySelectorAll('button:not(.globe-pin), a.btn, .tabs button, .field input')]
    .filter((el) => el.checkVisibility() && getComputedStyle(el).overflowX !== 'visible' && !el.matches('input'))
    .filter((el) => el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)
    .map(label);
  const wide = document.documentElement.scrollWidth > width + 1 ? ['the page is wider than the screen'] : [];
  return [...wide, ...cut];
};

for (const [name, prepare] of [
  [
    'text twice as large',
    // The browser's own setting for larger text. Only Chromium lets a test change it.
    async (page) =>
      (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } }),
  ],
  ['the narrowest screen', (page) => page.setViewportSize({ width: 320, height: 640 })],
]) {
  test(`with ${name}, nothing is cut off`, async ({ page, couple, client, onPhone, browserName }) => {
    test.skip(!onPhone || (name.startsWith('text') && browserName !== 'chromium'));
    test.slow(); // Many screens
    await client.createMemoryWithPhoto(couple.noa, couple.spaceId, { title: 'סוף שבוע ארוך בגליל' });
    await page.goto('/');
    await prepare(page);
    const problems = [];
    const look = async (screen) => problems.push(...(await page.evaluate(cutOff)).map((what) => `${screen}: ${what}`));
    for (const path of SCREENS) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await look(path);
    }
    await page.goto('/memories');
    await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
    await expect(page.getByRole('dialog', { name: 'חוויה חדשה' })).toBeVisible();
    await look('a new memory');
    await page.context().clearCookies();
    await page.goto('/login');
    await expect(page.getByLabel('אימייל')).toBeVisible();
    await look('/login');
    expect(problems).toEqual([]);
  });
}
