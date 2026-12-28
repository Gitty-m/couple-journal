import { day, expect, test } from './fixtures.js';

test('an event added from the calendar shows on the events page, and can be changed and deleted', async ({
  page,
  couple,
}) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/');
  await page.locator('.calendar-block').getByRole('button', { name: '+ אירוע', exact: true }).first().click();
  let dialog = page.getByRole('dialog', { name: 'אירוע חדש' });
  await dialog.getByLabel('שם האירוע').fill('ארוחת ערב');
  await dialog.getByLabel('תאריך', { exact: true }).fill(day(3));
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('/events');
  await page.getByRole('button', { name: /ארוחת ערב/ }).click();
  dialog = page.getByRole('dialog', { name: 'עריכת אירוע' });
  await dialog.getByLabel('שם האירוע').fill('ארוחת בוקר');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(page.getByRole('button', { name: /ארוחת בוקר/ })).toBeVisible();

  await page.getByRole('button', { name: /ארוחת בוקר/ }).click();
  await dialog.getByRole('button', { name: 'מחיקת האירוע' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'מחיקה' }).click();
  await expect(page.getByText('עוד לא הוספתם אירועים.')).toBeVisible();
});

test('on a narrow phone an event is three tidy lines: its name, the date, and how long until then', async ({
  page,
  couple,
  client,
  onPhone,
}) => {
  test.skip(!onPhone, 'on computers it is one row');
  await page.setViewportSize({ width: 360, height: 740 });
  const title = 'ארוחת ערב חגיגית עם כל המשפחה לכבוד יום הנישואין שלנו, במסעדה שליד הים';
  const event = { title, type: 'anniversary', date: day(3), yearly: true };
  await client.ok(couple.noa.cookie, 'POST', `/spaces/${couple.spaceId}/events`, event);
  await page.goto('/events');
  await page.locator('.space-switch:visible').getByRole('button', { name: 'שלי' }).click(); // Adds "משותף" to the date
  const row = page.getByRole('button', { name: /ארוחת ערב חגיגית/ });
  await expect(row).toContainText('משותף');

  const box = (selector) => row.locator(selector).boundingBox();
  const [name, icon, date, pill] = await Promise.all(['.title', '.sub .icon', '.sub-text', '.days-pill'].map(box));
  expect(icon.y).toBeGreaterThanOrEqual(name.y + name.height);
  expect(icon.y).toBeLessThan(date.y + date.height); // On the date's line
  expect(icon.y + icon.height).toBeGreaterThan(date.y);
  expect(date.height).toBeLessThan(30); // One line
  expect(pill.y).toBeGreaterThanOrEqual(date.y + date.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('an event every week: its next time on the events page, and each week in the calendar until its end', async ({
  page,
  couple,
  client,
}) => {
  await page.goto('/events');
  await page.locator('#main').getByRole('button', { name: 'הוספה' }).click();
  const dialog = page.getByRole('dialog', { name: 'אירוע חדש' });
  await dialog.getByLabel('שם האירוע').fill('פילאטיס');
  await dialog.getByLabel('תאריך', { exact: true }).fill(day(-14));
  await dialog.getByLabel('חוזר', { exact: true }).selectOption('weekly');
  await dialog.getByLabel(/עד מתי/).fill(day(14));
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByRole('button', { name: /פילאטיס/ });
  await expect(row).toContainText('כל שבוע');
  await expect(row).toContainText('היום!'); // two weeks after the first time
  const [event] = await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/events`);
  expect(event).toMatchObject({ repeat: 'weekly', repeatUntil: day(14), yearly: false });
});

/** The calendar on 1 February 2027, whatever day the tests run on. */
const FEBRUARY = '/?view=month&date=2027-02-01';
const dayButton = (page, name) => page.locator('.cal-grid').getByRole('button', { name });

test('an event with an hour says it in the calendar, the list and on the home page, by the hour of the day', async ({
  page,
  couple,
  client,
  onPhone,
}) => {
  await page.goto('/events');
  await page.locator('#main').getByRole('button', { name: 'הוספה' }).click();
  const dialog = page.getByRole('dialog', { name: 'אירוע חדש' });
  await dialog.getByText('אחר', { exact: true }).click();
  await dialog.getByLabel('שם האירוע').fill('קניות');
  await dialog.getByLabel('תאריך', { exact: true }).fill(day(1));
  await dialog.getByLabel('שעה (לא חובה)').fill('18:00');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /קניות/ })).toContainText('18:00');
  const early = { title: 'תור לרופא', type: 'other', date: day(1), time: '08:30' };
  await client.ok(couple.noa.cookie, 'POST', `/spaces/${couple.spaceId}/events`, early);

  await page.goto(`/?view=month&date=${day(1)}`);
  await expect(page.locator('.calendar-soon')).toContainText('קניות מחר ב־18:00');
  await expect(page.locator('.cal-agenda .row')).toHaveText([/תור לרופא\s*08:30 · אחר/, /קניות\s*18:00 · אחר/]);
  if (!onPhone) await expect(page.locator('.cal-cell.selected .cal-chip')).toHaveText(['08:30תור לרופא', '18:00קניות']);

  await page.locator('.cal-agenda').getByRole('button', { name: /קניות/ }).click();
  const edit = page.getByRole('dialog', { name: 'עריכת אירוע' });
  await edit.getByRole('button', { name: /ניקוי של שעה/ }).click();
  await edit.getByRole('button', { name: 'שמירה' }).click();
  await expect(edit).toBeHidden();
  await expect(page.locator('.cal-agenda .row')).toHaveText([/קניות\s*אחר/, /תור לרופא/]); // The whole day first
});

test('a holiday is one bar from its first day to its last, over two weeks, and moves whole', async ({
  page,
  couple,
  client,
  onPhone,
}) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto(FEBRUARY);
  await page.locator('.cal-agenda').getByRole('button', { name: '+ אירוע ביום הזה' }).click();
  let dialog = page.getByRole('dialog', { name: 'אירוע חדש' });
  await dialog.getByText('חופשה', { exact: true }).click();
  await dialog.getByLabel('שם האירוע').fill('אילת');
  await dialog.getByLabel('תאריך', { exact: true }).fill('2027-02-04');
  await dialog.getByLabel(/תאריך סיום/).fill('2027-02-08');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(dialog).toBeHidden();

  const bars = page.locator('.cal-month .cal-bar');
  await expect(bars).toHaveCount(2);
  const [first, second] = await Promise.all([bars.nth(0), bars.nth(1)].map((bar) => bar.boundingBox()));
  const cell = (n) => page.locator('.cal-cell').nth(n).boundingBox(); // The grid begins on 31 January
  const [thursday, saturday, sunday, monday] = await Promise.all([4, 6, 7, 8].map(cell));
  const isOver = (bar, from, to) => {
    expect(Math.abs(bar.x + bar.width - (from.x + from.width))).toBeLessThan(8); // Its beginning is on the right
    expect(Math.abs(bar.x - to.x)).toBeLessThan(8);
  };
  isOver(first, thursday, saturday);
  isOver(second, sunday, monday);

  await dayButton(page, /^6 בפברואר 2027.*אירוע אחד/).click({ position: { x: 20, y: 12 } }); // On its number: a bar may be over the rest
  await expect(page.locator('.cal-agenda .row')).toContainText('4–8 בפברואר, יום 3 מתוך 5');
  await expect(dayButton(page, /^9 בפברואר 2027.*אירוע/)).toHaveCount(0);
  if (onPhone) await expect(page.locator('.cal-month button.cal-bar')).toHaveCount(0);
  else {
    await bars.nth(1).click(); // The bar opens it, on any week
    dialog = page.getByRole('dialog', { name: 'עריכת אירוע' });
    await expect(dialog.getByLabel('שם האירוע')).toHaveValue('אילת');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }

  // Its first day moves, and the last one with it
  await page.locator('.cal-agenda').getByRole('button', { name: /אילת/ }).click();
  dialog = page.getByRole('dialog', { name: 'עריכת אירוע' });
  await dialog.getByLabel('תאריך', { exact: true }).fill('2027-02-14');
  await expect(dialog.getByLabel(/תאריך סיום/)).toHaveValue('2027-02-18');
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(dialog).toBeHidden();
  const [saved] = await client.ok(couple.noa.cookie, 'GET', `/spaces/${couple.spaceId}/events`);
  expect(saved).toMatchObject({ date: '2027-02-14', endDate: '2027-02-18' });
  await expect(bars).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await page.goto('/?view=week&date=2027-02-15');
  const inWeek = page.locator('.cal-week .cal-bar:visible');
  await expect(inWeek).toHaveCount(onPhone ? 5 : 1); // Stacked days each say which day of it they are
  if (onPhone) await expect(inWeek.nth(1)).toContainText('יום 2 מתוך 5');
});

test('a holiday that began is still ahead, and "how was it?" waits for its end', async ({ page, couple, client }) => {
  const add = (event) => client.ok(couple.noa.cookie, 'POST', `/spaces/${couple.spaceId}/events`, event);
  await add({ title: 'צפון', type: 'trip', date: day(-2), endDate: day(1) });
  await add({ title: 'דרום', type: 'trip', date: day(-5), endDate: day(-3) });
  await page.goto('/events');
  await expect(page.getByRole('button', { name: /צפון/ })).toContainText('עכשיו');
  await expect(page.locator('.muted-list').getByRole('button', { name: /דרום/ })).toBeVisible();
  await page.goto('/');
  await expect(page.locator('.today-strip')).toContainText('דרום');
  await expect(page.locator('.calendar-soon')).toContainText('צפון עכשיו');
});

test('a week with a holiday is no wider than the page', async ({ page, couple, client }) => {
  const trip = { title: 'אילת', type: 'trip', date: '2027-02-01', endDate: '2027-02-06' };
  await client.ok(couple.noa.cookie, 'POST', `/spaces/${couple.spaceId}/events`, trip);
  await page.goto('/?view=week&date=2027-02-03');
  await expect(page.locator('.cal-week .cal-bar:visible').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('emptying the hour by keyboard leaves the focus in its field', async ({ page, user, client }) => {
  const event = { title: 'קניות', type: 'other', date: day(1), time: '18:00' };
  await client.ok(user.cookie, 'POST', `/spaces/${user.spaceId}/events`, event);
  await page.goto('/events');
  await page.getByRole('button', { name: /קניות/ }).click();
  await page.getByRole('button', { name: /ניקוי של שעה/ }).press('Enter');
  await expect(page.getByLabel('שעה (לא חובה)')).toBeFocused();
  await expect(page.getByLabel('שעה (לא חובה)')).toHaveValue('');
});

test('a new event starts as a plain one, and does not come back every year', async ({ page, user, client }) => {
  await page.goto('/events');
  await page.getByRole('main').getByRole('button', { name: /הוספה/ }).first().click();
  const form = page.getByRole('dialog', { name: 'אירוע חדש' });
  await expect(form.getByRole('radio', { name: 'אחר' })).toBeChecked();
  await form.getByLabel('שם האירוע').fill('תור לרופא שיניים');
  await form.getByLabel('תאריך', { exact: true }).fill('2027-03-01');
  await form.getByRole('button', { name: 'שמירה' }).click();
  await expect(form).toBeHidden();
  const [event] = await client.ok(user.cookie, 'GET', `/spaces/${user.spaceId}/events`);
  expect(event).toMatchObject({ type: 'other', yearly: false });
});
