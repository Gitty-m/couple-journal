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
