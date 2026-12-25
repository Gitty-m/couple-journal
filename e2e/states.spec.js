import { day, expect, test } from './fixtures.js';

// Loading, nothing here yet, a failure and no connection never look alike, and each says what can be done.

/** What starts the app itself, and what only decorates it, goes on working: here it's the content that fails. */
const CONTENT =
  /\/api\/(idea-suggestions|social\/|users\/me\/activity\/|spaces\/[^/]+\/(events|memories|ideas|trash|feed|stories|notifications$|privacy|tags))/;
const fails = (page) =>
  page.route(CONTENT, (route) =>
    route.request().method() === 'GET' ? route.fulfill({ status: 500, json: {} }) : route.continue(),
  );

const retry = (page) => page.getByRole('button', { name: 'לנסות שוב' });

const SCREENS = [
  { path: '/', title: 'החוויות לא נטענו', empty: ['כאן יופיעו כל החוויות שלכם', 'אין אירועים ביום הזה'] },
  { path: '/memories', title: 'החוויות לא נטענו', empty: ['הוסיפו את החוויה הראשונה!', 'בניית היומן מהתמונות'] },
  { path: '/events', title: 'האירועים לא נטענו', empty: ['עוד לא הוספתם אירועים.'] },
  { path: '/ideas', title: 'ההצעות לא נטענו', empty: [] },
  { path: '/places', title: 'המקומות לא נטענו', empty: ['הדרכון עוד ריק.'] },
  { path: '/activity', title: 'הרשימה לא נטענה', empty: ['חוויות שפתחת יופיעו כאן.'] },
  { path: '/trash', title: 'סל המחזור לא נטען', empty: ['הסל ריק.'] },
  { path: '/couple', title: 'המספרים לא נטענו', empty: ['במספרים'] },
  // The feed and its stories load apart: both say so, and the count of retry buttons waits for the second.
  { path: '/feed', title: 'הפיד לא נטען', also: 'הסטוריז לא נטענו', empty: ['הפיד ריק', 'כאן יופיעו הסטוריז'] },
  { path: '/notifications', title: 'ההתראות לא נטענו', empty: ['אין התראות עדיין.'] },
  { path: '/privacy', title: 'מרכז הפרטיות לא נטען', empty: ['עוד אין עוקבים.'] },
  { path: '/memories/:id', title: 'החוויה לא נטענה', empty: ['החוויה לא נמצאה'] },
  { path: '/m/:id', title: 'החוויה לא נטענה', empty: ['החוויה לא נמצאה'] },
  { path: '/u/:handle', title: 'הפרופיל לא נטען', empty: ['הפרופיל לא נמצא', 'עוד לא פרסמתם חוויות.'] },
];

for (const { path, title, also, empty } of SCREENS) {
  test(`${path} that can't load says so, never that it's empty, and trying again brings it`, async ({
    page,
    couple,
    client,
  }) => {
    const memory = await client.createMemory(couple.noa, couple.spaceId, { title: 'פיקניק' });
    const { handle } = await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/profile`);
    await fails(page);
    await page.goto(path.replace(':id', memory.id).replace(':handle', handle));
    const alert = page.getByRole('alert').filter({ hasText: title });
    await expect(alert).toBeVisible();
    if (also) await expect(page.getByRole('alert').filter({ hasText: also })).toBeVisible();
    for (const text of empty) await expect(page.getByText(text)).toBeHidden();

    await page.unroute(CONTENT);
    for (let left = await retry(page).count(); left > 0; left -= 1) await retry(page).first().click();
    await expect(alert).toBeHidden();
    await expect(retry(page)).toHaveCount(0);
  });
}

test('while it loads there is a skeleton, and no word about being empty', async ({ page, couple }) => {
  let answer;
  const held = new Promise((resolve) => (answer = resolve));
  await page.route(`**/api/spaces/${couple.spaceId}/memories`, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/memories');
  await expect(page.getByRole('status', { name: 'טוען' })).toBeVisible();
  await expect(page.getByText('הוסיפו את החוויה הראשונה!')).toBeHidden();
  answer();
  await expect(page.getByText('הוסיפו את החוויה הראשונה!')).toBeVisible();
  await expect(page.getByRole('status', { name: 'טוען' })).toBeHidden();
});

test('a refresh that fails keeps what is shown, and says it may be old', async ({ page, couple, client }) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'פיקניק' });
  await page.goto('/memories');
  await expect(page.locator('.timeline')).toContainText('פיקניק');
  await fails(page);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByText('לא הצלחנו לרענן. מוצג מה שנטען קודם.')).toBeVisible();
  await expect(page.locator('.timeline')).toContainText('פיקניק');
  await page.unroute(CONTENT);
  await retry(page).click();
  await expect(page.getByText('לא הצלחנו לרענן.')).toBeHidden();
});

test("opened with no connection it says so instead of asking to sign in, and opens by itself once there's one", async ({
  page,
  couple,
}) => {
  expect(couple.spaceId).toBeTruthy();
  const api = '**/api/**';
  await page.route(api, (route) => route.abort());
  await page.goto('/events');
  await expect(page.getByRole('heading', { level: 1, name: 'היומן לא נטען' })).toBeVisible();
  await expect(page.getByText('אין חיבור ליומן.')).toBeVisible();
  await expect(page).toHaveURL(/\/events$/);
  await page.unroute(api);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByRole('heading', { level: 1, name: 'אירועים ותאריכים' })).toBeVisible();
});

test('words with no space, like a long link from a map, never make a page wider than the screen', async ({
  page,
  couple,
  client,
}) => {
  const { noa, spaceId } = couple;
  const link = 'https://www.google.com/maps/place/Beit+Yanai+Beach/@32.3859,34.8633,17z/data=!3m1!4b1!4m6';
  const memory = await client.createMemory(noa, spaceId, { title: link, place: link, text: link });
  await client.ok(noa.cookie, 'POST', `/spaces/${spaceId}/events`, {
    type: 'date',
    title: link,
    date: day(1),
    notes: link,
  });
  await client.ok(noa.cookie, 'POST', `/spaces/${spaceId}/ideas`, { category: 'dates', text: link });
  await client.ok(noa.cookie, 'POST', `/spaces/${spaceId}/comments`, { memoryId: memory.id, text: link });
  for (const path of [
    '/',
    '/memories',
    `/memories/${memory.id}`,
    '/events',
    '/ideas',
    '/places',
    '/search?q=google',
    '/couple',
  ]) {
    await page.goto(path);
    await expect(page.getByText('google.com').first(), path).toBeAttached();
    await page.waitForLoadState('networkidle');
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, path).toBeLessThanOrEqual(0);
  }
});
