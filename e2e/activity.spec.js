import { expect, test } from './fixtures.js';

const bookmarkOf = (page, title) => page.getByRole('button', { name: `סימנייה: ${title}` });
const rows = (page) => page.locator('.activity-row .title');

test('a bookmark in the journal is in "שמרתי", and the partner sees no sign of it', async ({
  page,
  couple,
  client,
  openAs,
}) => {
  await client.createMemoryWithPhoto(couple.yoav, couple.spaceId, { title: 'טיול בצפון' });
  await page.goto('/memories');
  await expect(bookmarkOf(page, 'טיול בצפון')).toHaveAttribute('aria-pressed', 'false');
  const saved = page.waitForResponse((res) => res.url().includes('/activity/saved/') && res.ok());
  await bookmarkOf(page, 'טיול בצפון').click();
  await expect(bookmarkOf(page, 'טיול בצפון')).toHaveAttribute('aria-pressed', 'true');
  await saved;
  await page.reload();
  await expect(bookmarkOf(page, 'טיול בצפון')).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/activity?list=saved');
  await expect(rows(page)).toHaveText(['טיול בצפון']);

  const his = await openAs(couple.yoav);
  await his.goto('/memories');
  await expect(bookmarkOf(his, 'טיול בצפון')).toHaveAttribute('aria-pressed', 'false');
  await his.goto('/activity?list=saved');
  await expect(his.getByText('הסימנייה שעל כל חוויה שומרת אותה לכאן.')).toBeVisible();

  // Taking it off from the list itself, where it can still be put back
  await bookmarkOf(page, 'טיול בצפון').click();
  await expect(bookmarkOf(page, 'טיול בצפון')).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(page.getByText('הסימנייה שעל כל חוויה שומרת אותה לכאן.')).toBeVisible();
});

test('opening a memory lists it once, and the list leads back to it; it can be switched off and cleared', async ({
  page,
  couple,
  client,
}) => {
  for (const title of ['פיקניק', 'שקיעה ביפו']) await client.createMemory(couple.noa, couple.spaceId, { title });
  await page.goto('/memories');
  await expect(page.getByRole('link', { name: /פיקניק/ })).toBeVisible();
  await page.goto('/activity');
  await expect(page.getByText('חוויות שפתחת יופיעו כאן.')).toBeVisible(); // Seeing the list isn't opening

  for (const title of ['פיקניק', 'שקיעה ביפו', 'פיקניק']) {
    const listed = page.waitForResponse((res) => res.url().includes('/activity/viewed/'));
    await page.goto('/memories');
    await page.getByRole('link', { name: new RegExp(title) }).click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await listed;
  }
  await page.goto('/activity');
  await expect(rows(page)).toHaveText(['פיקניק', 'שקיעה ביפו']);
  await page.getByRole('link', { name: /שקיעה ביפו/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'שקיעה ביפו' })).toBeVisible();

  await page.goto('/activity');
  await page.getByRole('checkbox', { name: 'לשמור את החוויות שפתחתי' }).click();
  await expect(page.getByRole('checkbox', { name: 'לשמור את החוויות שפתחתי' })).not.toBeChecked();
  await page.getByRole('button', { name: 'ניקוי הרשימה' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'ניקוי' }).click();
  await expect(page.getByText('הצפיות לא נשמרות. אפשר להפעיל את זה למעלה.')).toBeVisible();
  await page.goto('/memories');
  await page.getByRole('link', { name: /פיקניק/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'פיקניק' })).toBeVisible();
  await page.goto('/activity');
  await expect(page.getByText('הצפיות לא נשמרות. אפשר להפעיל את זה למעלה.')).toBeVisible();
});

test('a bookmark that did not reach the server goes back, and says why', async ({ page, couple, client }) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'פיקניק' });
  await page.goto('/memories');
  await page.route('**/activity/saved/**', (route) => route.abort());
  await bookmarkOf(page, 'פיקניק').click();
  await expect(page.getByText('אין חיבור לשרת, בדקו את החיבור ונסו שוב')).toBeVisible();
  await expect(bookmarkOf(page, 'פיקניק')).toHaveAttribute('aria-pressed', 'false');
});

test('a like and a share in the community are listed for whoever did them', async ({ page, couple, client }) => {
  const { id } = await client.createMemory(couple.noa, couple.spaceId, { title: 'פיקניק' });
  await client.ok(couple.noa.cookie, 'PATCH', `/spaces/${couple.spaceId}/memories/${id}/visibility`, {
    visibility: 'link',
  });
  await page.goto(`/m/${id}`);
  const liked = page.waitForResponse((res) => res.url().includes('/likes/') && res.ok());
  await page.getByRole('button', { name: /לייקים/ }).click();
  await liked;
  await page.goto('/more');
  await page
    .getByRole('main')
    .getByRole('link', { name: /הפעילות שלי/ })
    .click();
  for (const name of ['אהבתי', 'שיתפתי']) {
    await page.getByRole('tab', { name }).click();
    await expect(rows(page)).toHaveText(['פיקניק']);
  }
});
