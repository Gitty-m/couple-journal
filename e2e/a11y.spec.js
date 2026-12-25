import AxeBuilder from '@axe-core/playwright';
import { addMonths, parseIsoDate, toIsoDate } from '../client/src/utils/dates.js';
import { day, expect, test } from './fixtures.js';

const STANDARD = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** Good practice that the standard's tags leave out: names that match what's written, headings in order, landmarks. */
const ALSO = [
  'label-content-name-mismatch',
  'landmark-one-main',
  'page-has-heading-one',
  'heading-order',
  'region',
  'scrollable-region-focusable',
];
/** What a finger needs, in pixels (`--hit` in styles/tokens.css). */
const HIT = 44;

/**
 * Problems we already know, by axe rule.
 * Anything else fails. The list is empty, and should stay so.
 */
const KNOWN = {};

const SCREENS = [
  ['home', '/'],
  ['memories', '/memories'],
  ['places', '/places'],
  ['events', '/events'],
  ['feed', '/feed'],
  ['ideas', '/ideas'],
  ['privacy', '/privacy'],
  ['profile', '/profile'],
  ['settings', '/settings'],
  ['the account settings', '/settings/account'],
  ['the settings of this device', '/settings/device'],
  ['a copy and backups', '/settings/data'],
  ['leaving', '/settings/leaving'],
  ['trash', '/trash'],
  ['activity', '/activity?list=saved'],
  ['a problem', '/problem?page=/settings&error=a1b2c3d4'],
  ['the accessibility statement', '/accessibility'],
  ['the privacy policy', '/privacy-policy'],
  ['the terms', '/terms'],
  ['notifications', '/notifications'],
  ['more', '/more'],
  ['couple', '/couple'],
  ['import', '/memories/import'],
  // These two need the memory's address, known only once it's made
  ['a memory', '/memories/'],
  ['a shared memory', '/m/'],
];

/** `known`: the rules that may still fail. */
async function expectNoNewProblems(page, known = KNOWN) {
  // Let entrance animations end (or be cut short): half-transparent text has no real contrast to measure.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const { violations } = await new AxeBuilder({ page })
    .options({
      runOnly: { type: 'tag', values: STANDARD },
      rules: Object.fromEntries(ALSO.map((rule) => [rule, { enabled: true }])),
    })
    .analyze();
  const fresh = violations
    .filter(({ id }) => !(id in known))
    .map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target.join(' ')).join(' | ')}`);
  expect(fresh).toEqual([]);
}

test('accessibility: login', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByLabel('אימייל')).toBeVisible();
  await expectNoNewProblems(page);
});

test('accessibility: a forgotten password', async ({ page }) => {
  await page.goto('/recover');
  await expect(page.getByLabel('קוד השחזור')).toBeVisible();
  await expectNoNewProblems(page);
});

/** The couple's journal with something on every screen: two located photos, events, a story, a public profile. */
async function fillJournal(client, { noa, spaceId }) {
  const send = (method, path, body) => client.ok(noa.cookie, method, `/spaces/${spaceId}${path}`, body);
  const photos = [];
  for (const longitude of [35.5, 35.6])
    photos.push(await client.uploadPhoto(noa, spaceId, { latitude: 32.8, longitude }));
  const photoIds = photos.map((p) => p.id);
  // From exactly a month ago, for the strip on the home page
  const date = toIsoDate(addMonths(parseIsoDate(day()), -1));
  const memory = await client.createMemory(noa, spaceId, { title: 'טיול בצפון', date, photoIds });
  await send('POST', '/events', { title: 'דייט', type: 'date', date: day(), yearly: false });
  // Yesterday's: the home page asks how it was
  await send('POST', '/events', { title: 'הצגה', type: 'date', date: day(-1), yearly: false });
  await send('POST', '/events', { title: 'קונצרט', type: 'trip', date: day(-40), yearly: false });
  // And in the trash, one of each
  const deletedMemory = await client.createMemoryWithPhoto(noa, spaceId, { title: 'נמחקה' });
  await send('DELETE', `/memories/${deletedMemory.id}`);
  const deletedEvent = await send('POST', '/events', { title: 'בוטל', type: 'other', date: day(9), yearly: false });
  await send('DELETE', `/events/${deletedEvent.id}`);
  await send('PATCH', '/profile', { visibility: 'public' });
  await send('PATCH', `/memories/${memory.id}/visibility`, { visibility: 'public' });
  await client.ok(noa.cookie, 'PUT', `/users/me/activity/saved/${memory.id}`);
  await send('POST', '/stories', { kind: 'text', text: 'ערב טוב', visibility: 'private' });
  return memory;
}

/** Opens a screen and waits until all of it is there. */
async function openScreen(page, path, memory) {
  await page.goto(path.length > 1 && path.endsWith('/') ? path + memory.id : path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
}

for (const [name, path] of SCREENS) {
  test(`accessibility: ${name}`, async ({ page, couple, client }) => {
    await openScreen(page, path, await fillJournal(client, couple));
    if (name === 'home') {
      await expect(page.locator('.today-strip')).toContainText('איך היה?');
      await expectNoNewProblems(page);
      await page.getByRole('button', { name: 'לא הפעם' }).click(); // Then comes the memory from this day
      await expect(page.locator('.today-strip')).toContainText('היום לפני חודש');
    }
    await expectNoNewProblems(page);
  });
}

// The night colors (styles/dark.css) on the screens with the most kinds of color, when chosen in the settings.
for (const [name, path] of SCREENS.filter(([, p]) =>
  ['/', '/events', '/memories/', '/settings/device', '/trash'].includes(p),
))
  test(`accessibility at night: ${name}`, async ({ page, couple, client }) => {
    await page.addInitScript(() => localStorage.setItem('zugi_theme', 'dark'));
    await openScreen(page, path, await fillJournal(client, couple));
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expectNoNewProblems(page);
  });

test('accessibility: a conversation with the journal', async ({ page, couple, client, onPhone }) => {
  await openScreen(page, '/', await fillJournal(client, couple));
  const chat = page.getByRole('region', { name: 'הצ׳אט של היומן' });
  for (const text of ['מתי הטיול בצפון?', 'מה יש לנו היום?', 'רעיון לדייט']) {
    await chat.getByLabel('מה לעשות ביומן?').fill(text);
    await chat.getByRole('button', { name: 'שליחה' }).click();
  }
  await expect(chat.locator('.chat-idea').first()).toBeVisible();
  await expectNoNewProblems(page);
  if (!onPhone) return;
  for (const button of await chat.getByRole('button').all())
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(HIT);
});

test('on a phone, everything to press is as big as a finger', async ({ page, couple, client, onPhone }) => {
  test.skip(!onPhone, 'computers have smaller buttons');
  test.slow(); // Ten screens
  const memory = await fillJournal(client, couple);
  const small = [];
  for (const [name, path] of SCREENS) {
    await openScreen(page, path, memory);
    const found = await page.evaluate((hit) => {
      const inSentence = 'p';
      return [...document.querySelectorAll('a, button')]
        .filter((el) => el.checkVisibility() && !el.matches('.skip-link') && !el.closest(inSentence))
        .map((el) => ({ el, box: el.getBoundingClientRect() }))
        .filter(({ box }) => Math.round(box.width) < hit || Math.round(box.height) < hit)
        .map(({ el, box }) => `${el.className || el.textContent}: ${Math.round(box.width)}x${Math.round(box.height)}`);
    }, HIT);
    small.push(...found.map((what) => `${name}: ${what}`));
  }
  expect(small).toEqual([]);
});

test("accessibility: someone else's memory, and reporting it", async ({ page, user, newUser, client, onPhone }) => {
  expect(user.spaceId).toBeTruthy();
  const other = await newUser('רוני');
  const memory = await client.createMemory(other, other.spaceId, { title: 'ערב בעיר' });
  const send = (method, path, body) => client.ok(other.cookie, method, `/spaces/${other.spaceId}${path}`, body);
  await send('PATCH', `/memories/${memory.id}/visibility`, { visibility: 'link' });
  await send('POST', '/comments', { memoryId: memory.id, text: 'היה כיף' });
  await openScreen(page, '/m/', memory);
  await expect(page.getByText('היה כיף')).toBeVisible();
  await expectNoNewProblems(page);
  const buttons = page.getByRole('button', { name: 'דיווח' });
  await expect(buttons).toHaveCount(2); // The memory and the comment
  if (onPhone) {
    for (const button of await buttons.all()) {
      const { width, height } = await button.boundingBox();
      expect(Math.round(Math.min(width, height))).toBeGreaterThanOrEqual(HIT);
    }
  }
  await buttons.first().click();
  await page.getByRole('dialog', { name: 'דיווח על חוויה' }).getByText('ספאם או הונאה').click();
  await expectNoNewProblems(page);
});

test('the keyboard can skip the navigation, and move through photos', async ({ page, couple, client, browserName }) => {
  const memory = await fillJournal(client, couple);
  await openScreen(page, '/m/', memory);
  const skip = page.getByRole('link', { name: 'דילוג לתוכן' });
  // Safari's Tab passes over links unless its settings say otherwise.
  if (browserName === 'webkit') await skip.focus();
  else await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`/m/${memory.id}$`));

  const photos = page.getByRole('group', { name: 'תמונות החוויה' });
  const count = page.locator('.carousel-count');
  await photos.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(count).toHaveText('2/2');
  await page.keyboard.press('ArrowRight');
  await expect(count).toHaveText('1/2');
});

test('accessibility: a form in a dialog, and a question above it', async ({ page, user }) => {
  expect(user.spaceId).toBeTruthy();
  await page.goto('/memories');
  await page.getByRole('button', { name: 'חוויה', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await dialog.getByLabel('מה עשיתם?').fill('שקיעה');
  await expectNoNewProblems(page, {});
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expectNoNewProblems(page, {});
});

test("accessibility: a year's book", async ({ page, couple, client }) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'פיקניק', date: '2025-05-01', place: 'גליל' });
  await page.goto('/memories/book');
  await expect(page.getByRole('heading', { level: 1, name: '2025' })).toBeVisible();
  await expectNoNewProblems(page);
});
