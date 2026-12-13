import { expect, test } from './fixtures.js';

test('one invites, the other joins by the link, and both are in the same journal', async ({
  page,
  user,
  newUser,
  openAs,
}) => {
  await page.goto('/couple');
  await page.getByRole('button', { name: 'יצירת קוד הזמנה' }).click();
  const code = (await page.locator('.invite-code').textContent()).trim();
  expect(code).toMatch(/^[A-Z2-9]{8}$/);

  const partner = await openAs(await newUser('יואב'));
  await partner.goto(`/couple?code=${code}`);
  await expect(partner.getByLabel('הקוד שקיבלת')).toHaveValue(code);
  await partner.getByRole('button', { name: 'הצטרפות' }).click();
  await expect(partner.getByRole('heading', { level: 1, name: 'המרחב שלנו' })).toBeVisible();
  await expect(partner.locator('.hello:visible')).toHaveText('יואב & נועה');

  // The inviter's page notices by itself.
  await expect(page.getByText('מחוברים עם יואב')).toBeVisible();
  expect(user.id).toBeTruthy();
});

test('the switch moves between our journal and mine', async ({ page, couple, client }) => {
  await client.createMemory(couple.noa, couple.noa.spaceId, { title: 'רק שלי' });
  await client.createMemory(couple.yoav, couple.spaceId, { title: 'של שנינו' });
  const journal = (name) => page.locator('.space-switch:visible').getByRole('button', { name });

  await page.goto('/memories');
  await expect(page.getByRole('heading', { level: 1, name: 'החוויות שלנו' })).toBeVisible();
  await expect(page.getByText('של שנינו')).toBeVisible();
  await expect(page.getByText('רק שלי')).toBeHidden();

  await journal('שלי').click();
  await expect(page.getByRole('heading', { level: 1, name: 'החוויות שלי' })).toBeVisible();
  await expect(page.getByText('רק שלי')).toBeVisible();
  await expect(page.getByText('של שנינו')).toBeVisible();

  await journal('שלנו').click();
  await expect(page.getByText('רק שלי')).toBeHidden();
});
