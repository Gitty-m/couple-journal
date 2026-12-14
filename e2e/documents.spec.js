import { expect, test } from './fixtures.js';

const DOCUMENTS = ['הצהרת נגישות', 'מדיניות פרטיות', 'תנאי שימוש'];
const title = (page, name) => page.getByRole('heading', { level: 1, name });

test('before signing in, the three documents open and say that they are drafts', async ({ openAs }) => {
  const visitor = await openAs();
  for (const address of ['/register', '/login']) {
    for (const name of DOCUMENTS) {
      await visitor.goto(address);
      await visitor.getByRole('contentinfo').getByRole('link', { name }).click();
      await expect(title(visitor, name)).toBeVisible();
      await expect(visitor.getByText('עורך דין לא בדק את המסמך')).toBeVisible();
      await expect(visitor.locator('.to-fill').first()).toContainText('להשלמה');
    }
  }
  // From one to another
  await visitor.getByRole('navigation', { name: 'מסמכים נוספים' }).getByRole('link', { name: 'הצהרת נגישות' }).click();
  await expect(title(visitor, 'הצהרת נגישות')).toBeVisible();
  await visitor.getByRole('main').getByRole('link', { name: 'דיווח על בעיה' }).click();
  await expect(visitor.getByRole('group', { name: 'מה יצורף לדיווח' })).toContainText('המסך: /accessibility');
});

test('reading the terms on the way in does not lose the invitation', async ({ openAs }) => {
  const invited = await openAs();
  await invited.goto('/couple?code=ABCD2345');
  const invitation = invited.getByText('הוזמנתם ליומן זוגי');
  await expect(invitation).toBeVisible();
  await invited.getByRole('link', { name: 'תנאי שימוש' }).click();
  await invited.getByRole('link', { name: 'מדיניות פרטיות' }).click();
  await invited.getByRole('link', { name: 'ליומן', exact: true }).click();
  await expect(invitation).toBeVisible();
});

test('the settings lead to each of them, and back to the journal', async ({ page, couple }) => {
  expect(couple.spaceId).toBeTruthy();
  for (const name of DOCUMENTS) {
    await page.goto('/settings');
    await page.getByRole('link', { name }).click();
    await expect(title(page, name)).toBeVisible();
  }
  await page.getByRole('link', { name: 'ליומן', exact: true }).click();
  await expect(title(page, 'המרחב שלנו')).toBeVisible();
});
