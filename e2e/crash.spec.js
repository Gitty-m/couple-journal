import { expect, test } from './fixtures.js';

// Something the screens can't draw, as if from a bug: each part that fails says so, and the rest keeps working.
const answer = (page, url, json) => page.route(url, (route) => route.fulfill({ json }));
const notice = (scope) => scope.getByRole('heading', { name: 'משהו השתבש' });

test('a page that fails says so, the navigation still works, and another page opens as usual', async ({
  page,
  user,
  client,
}) => {
  await client.createMemory(user, user.spaceId, { title: 'פיקניק' });
  await page.route('**/spaces/*/memories', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: (await response.json()).map((m) => ({ ...m, visibility: 'no-such' })) });
  });
  const nav = page.locator('nav:visible, .sidebar:visible').last();
  await page.goto('/events');
  await nav.getByRole('link', { name: 'חוויות' }).click();
  await expect(notice(page)).toBeVisible();
  await expect(page.getByText('המידע שלכם שמור.')).toBeVisible();

  await nav.getByRole('link', { name: 'קהילה' }).click();
  await expect(notice(page)).toBeHidden();
  await expect(page).toHaveURL(/\/feed$/);

  await nav.getByRole('link', { name: 'חוויות' }).click();
  await expect(notice(page)).toBeVisible();
  await page.unroute('**/spaces/*/memories');
  await page.getByRole('button', { name: 'לרענן את הדף' }).click();
  await expect(page.locator('.timeline')).toContainText('פיקניק');
});

test('a form that fails says so inside its dialog, which still closes', async ({ page, user }) => {
  const event = {
    id: 'e1',
    spaceId: user.spaceId,
    type: 'no-such',
    title: 'יום מוזר',
    date: '2030-01-01',
    yearly: null,
  };
  await answer(page, '**/spaces/*/events', [event]);
  await page.goto('/events');
  await page.getByRole('button', { name: /יום מוזר/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(notice(dialog)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /יום מוזר/ })).toBeVisible();
});

test('a shared page that fails says so to a visitor, who can still sign in', async ({ openAs }) => {
  const visitor = await openAs();
  await answer(visitor, '**/api/social/memories/*', { id: 'm1', title: 'בלי כלום' });
  await visitor.goto('/m/00000000-0000-4000-8000-000000000000');
  await expect(notice(visitor)).toBeVisible();
  await expect(visitor.getByRole('link', { name: 'כניסה' })).toBeVisible();
});

test('when the whole app fails there is still a way back', async ({ page, user }) => {
  await answer(page, '**/api/spaces', [{ id: user.spaceId, type: 'couple' }]);
  await page.goto('/memories');
  await expect(notice(page)).toBeVisible();
  await page.unroute('**/api/spaces');
  await page.getByRole('link', { name: 'לדף הבית' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'המרחב שלנו' })).toBeVisible();
});
