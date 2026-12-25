import { PASSWORD, expect, test } from './fixtures.js';

test('the settings are a short menu: each group opens on its own page, and back', async ({ page, couple }) => {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { level: 1, name: 'הגדרות' })).toBeVisible();
  await page.getByRole('link', { name: /הפרופיל והחשבון/ }).click();
  await expect(page).toHaveURL(/\/settings\/account$/);
  await expect(page.getByLabel('השם שלך')).toBeVisible();
  await expect(page.getByRole('button', { name: 'התנתקות מכל המכשירים' })).toBeVisible();
  await page.goBack(); // ("חזרה" is there on a phone; a computer has the sidebar)
  await expect(page).toHaveURL(/\/settings$/);

  // An older link to a part of the long page opens the page that has it
  await page.goto('/settings#backup');
  await expect(page).toHaveURL(/\/settings\/data#backup$/);
  await expect(page.locator('#backup')).toBeVisible();
  await page.goto('/settings/nothing-here');
  await expect(page).toHaveURL(/\/settings$/);
  expect(couple.spaceId).toBeTruthy();
});

test('light until another choice; dark or like the device changes at once, and stays on this device', async ({
  page,
  couple,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/settings/device');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');
  const choices = page.getByRole('radiogroup', { name: 'מראה' });
  await expect(choices.getByRole('radio', { name: 'בהיר' })).toBeChecked();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'light'); // a dark device alone doesn't change it

  await choices.getByText('כהה').click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(21, 22, 28)');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('radio', { name: 'כהה' })).toBeChecked();

  await page.getByRole('radiogroup', { name: 'מראה' }).getByText('כמו במכשיר').click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark'); // follows the device as it changes
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(couple.spaceId).toBeTruthy();
});

test('the signed-in devices are listed, and a lost one is signed out from here', async ({ page, couple, client }) => {
  const { noa } = couple;
  const phone = (await client.api(null, 'POST', '/auth/login', { email: noa.email, password: PASSWORD })).cookie;
  await page.goto('/settings/account');
  const devices = page.locator('#devices');
  await expect(devices.getByRole('heading', { name: 'המכשירים המחוברים' })).toBeVisible();
  await expect(devices.getByText('המכשיר הזה')).toHaveCount(1);
  const others = devices.getByRole('button', { name: /^ניתוק / });
  const before = await others.count();
  expect(before).toBeGreaterThan(0);

  await others.last().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'ניתוק', exact: true }).click();
  await expect(others).toHaveCount(before - 1);
  await expect(page.getByText(/נותק$/)).toBeVisible();
  const lists = [];
  for (const cookie of [noa.cookie, phone]) lists.push((await client.api(cookie, 'GET', '/users/me')).status);
  expect(lists.filter((status) => status === 401)).toHaveLength(1);
});

test('a copy brings back what was deleted, and nothing twice', async ({ page, user, client, baseURL }) => {
  const memory = await client.createMemory(user, user.spaceId, { title: 'ערב קריוקי', date: '2025-02-01' });
  const answer = await fetch(`${baseURL}/api/users/me/export`, { headers: { cookie: user.cookie } });
  const copy = Buffer.from(await answer.arrayBuffer());
  await client.ok(user.cookie, 'DELETE', `/spaces/${user.spaceId}/memories/${memory.id}`);

  await page.goto('/settings/data');
  const card = page.locator('#restore');
  const choose = (name) =>
    card.getByLabel('קובץ העותק').setInputFiles({ name, mimeType: 'application/zip', buffer: copy });
  await choose('copy.zip');
  await card.getByRole('button', { name: 'שחזור מהעותק' }).click();
  await expect(card.getByRole('status')).toContainText('חזרו ליומן: חוויה אחת.');
  await card.getByRole('button', { name: 'שחזור מהעותק' }).click();
  await expect(card.getByRole('status')).toContainText('לא היה מה להחזיר');
  await page.goto('/memories');
  await expect(page.locator('.timeline')).toContainText('ערב קריוקי');
});
