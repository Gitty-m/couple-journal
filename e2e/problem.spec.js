import { expect, test } from './fixtures.js';

const received = (page) => page.getByRole('heading', { name: 'הדיווח התקבל' });

test('writing about a problem from the settings shows what goes with it, and sends only that', async ({
  page,
  couple,
}) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/settings');
  await page.getByRole('link', { name: /דיווח על בעיה/ }).click();
  const details = page.getByRole('group', { name: 'מה יצורף לדיווח' });
  await expect(details).toContainText('המסך: /settings');
  await expect(details).toContainText('גרסת האפליקציה');
  await expect(page.getByText('שום דבר מהיומן לא מצורף')).toBeVisible();

  const send = page.getByRole('button', { name: 'שליחה' });
  await expect(send).toBeDisabled();
  await page.getByLabel('מה קרה?').fill('הכפתור לא עובד');
  await details.getByRole('checkbox', { name: /הדפדפן/ }).uncheck();

  // Nothing says it arrived before the server did
  await page.route('**/api/problems', (route) => route.abort());
  await send.click();
  await expect(page.getByRole('alert')).toContainText('אין חיבור לשרת');
  await expect(received(page)).toBeHidden();
  await expect(page.getByLabel('מה קרה?')).toHaveValue('הכפתור לא עובד');
  await page.unroute('**/api/problems');

  const request = page.waitForRequest('**/api/problems');
  await send.click();
  await expect(received(page)).toBeVisible();
  await expect(received(page)).toBeFocused();
  const body = (await request).postDataJSON();
  expect(body).toEqual({
    text: 'הכפתור לא עובד',
    details: { page: '/settings', screen: expect.any(String), version: expect.any(String) },
  });
  await page.getByRole('link', { name: 'חזרה ליומן' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'המרחב שלנו' })).toBeVisible();
});

test('what failed leads to it, with the id of the error and without saying whose memory it was', async ({
  page,
  user,
  client,
}) => {
  const { id } = await client.createMemory(user, user.spaceId, { title: 'פיקניק' });
  await page.route(`**/memories/${id}`, (route) =>
    route.request().resourceType() === 'document'
      ? route.continue()
      : route.fulfill({ status: 500, json: { error: { message: 'תקלה', id: 'a1b2c3d4' } } }),
  );
  await page.goto(`/memories/${id}`);
  await page.getByRole('link', { name: 'לדווח על הבעיה' }).click();
  const details = page.getByRole('group', { name: 'מה יצורף לדיווח' });
  await expect(details).toContainText('המסך: /memories/…');
  await expect(details).toContainText('מזהה השגיאה: a1b2c3d4');
  expect(page.url()).not.toContain(id);
});

test('a screen that crashed leads to it too, and says where in the code and not what was there', async ({
  page,
  user,
}) => {
  await page.route('**/spaces/*/memories', (route) =>
    route.fulfill({ json: [{ id: 'm1', spaceId: user.spaceId, title: 'סוד', photos: [], visibility: 'no-such' }] }),
  );
  await page.goto('/memories');
  await page.getByRole('link', { name: 'לדווח על הבעיה' }).click();
  const details = page.getByRole('group', { name: 'מה יצורף לדיווח' });
  await expect(details).toContainText(/מזהה השגיאה: \w*Error/);
  await expect(details).not.toContainText('סוד');
});

test('someone who cannot get in can write from the sign-in page', async ({ openAs }) => {
  const visitor = await openAs();
  await visitor.goto('/login');
  await visitor.getByRole('contentinfo').getByRole('link', { name: 'דיווח על בעיה' }).click();
  await visitor.getByLabel('מה קרה?').fill('לא מצליחים להיכנס');
  await visitor.getByRole('button', { name: 'שליחה' }).click();
  await expect(received(visitor)).toBeVisible();
});
