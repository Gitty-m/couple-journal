import { randomUUID } from 'node:crypto';
import { day, expect, PASSWORD, test } from './fixtures.js';

test('one invites, the other joins by the link, and both are in the same journal', async ({
  page,
  user,
  newUser,
  openAs,
  onPhone,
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
  const ours = partner.locator('.space-switch:visible').getByRole('button', { name: 'שלנו' });
  await expect(ours).toHaveAttribute('aria-pressed', 'true');
  if (!onPhone) await expect(partner.locator('.hello:visible')).toHaveText('יואב & נועה');

  // The inviter's page notices by itself.
  await expect(page.getByRole('heading', { level: 1, name: 'אנחנו' })).toBeVisible();
  await expect(page.locator('.couple-names')).toContainText('יואב');
  expect(user.id).toBeTruthy();
});

test('an invitation that was sent waits on its page, and once cancelled it explains itself and how to get another', async ({
  page,
  user,
  newUser,
  openAs,
}) => {
  expect(user.id).toBeTruthy();
  await page.goto('/couple');
  await page.getByRole('button', { name: 'יצירת קוד הזמנה' }).click();
  const code = (await page.locator('.invite-code').textContent()).trim();
  await page.reload();
  await expect(page.locator('.invite-code')).toHaveText(code);
  await page.getByRole('button', { name: 'ביטול ההזמנה' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'לבטל את ההזמנה' }).click();
  await expect(page.getByRole('button', { name: 'יצירת קוד הזמנה' })).toBeVisible();

  const partner = await openAs(await newUser('יואב'));
  await partner.goto(`/couple?code=${code}`);
  await partner.getByRole('button', { name: 'הצטרפות' }).click();
  const problem = partner.getByRole('alert').filter({ hasText: 'ההזמנה בוטלה' });
  await expect(problem.getByRole('button', { name: 'לבקש קוד חדש' })).toBeVisible();
  await expect(partner.getByText('נועה')).toHaveCount(0); // Not a word about whose it was
  await partner.getByRole('button', { name: 'יצירת קוד הזמנה' }).click(); // The other way on
  await expect(partner.locator('.invite-code')).toHaveText(/^[A-Z2-9]{8}$/);
});

test('someone new opens the link, signs up, and lands in the journal of both', async ({ client, newUser, openAs }) => {
  const inviter = await newUser('נועה');
  const { code } = await client.ok(inviter.cookie, 'POST', '/couple/invite');
  const page = await openAs();
  await page.goto(`/couple?code=${code}`);
  await expect(page.getByText('הוזמנתם ליומן זוגי. נרשמים, ומצטרפים אליו')).toBeVisible();
  await page.getByRole('link', { name: 'התחברות' }).click(); // And back: the invitation isn't lost on the way
  await expect(page.getByText('הוזמנתם ליומן זוגי. נכנסים, ומצטרפים אליו')).toBeVisible();
  await page.getByRole('link', { name: 'הרשמה' }).click();
  await expect(page.getByText('הוזמנתם ליומן זוגי. נרשמים, ומצטרפים אליו')).toBeVisible();
  await page.getByLabel('אימייל').fill(`e2e-${randomUUID()}@example.com`);
  await page.getByLabel('סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'הרשמה' }).click();
  await page.getByRole('link', { name: 'אדלג בינתיים' }).click();
  await expect(page.getByLabel('הקוד שקיבלת')).toHaveValue(code);
  await page.getByRole('button', { name: 'הצטרפות' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'המרחב שלנו' })).toBeVisible();
  await expect(page.locator('.space-switch:visible').getByRole('button', { name: 'שלנו' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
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

test('"us": the time together, what is next and the numbers; disconnecting is only in the settings', async ({
  page,
  couple,
  client,
}) => {
  const { noa, yoav, spaceId } = couple;
  await client.createMemoryWithPhoto(noa, spaceId, { title: 'טיול', latitude: 32.8, longitude: 35.5 });
  await client.createMemory(yoav, spaceId, { title: 'ערב', date: day(-989) });
  await client.createMemory(noa, noa.spaceId, { title: 'רק שלי' });
  await client.ok(noa.cookie, 'PATCH', '/couple', { relationshipStart: day(-990) });

  await page.goto('/couple');
  await page.locator('.space-switch:visible').getByRole('button', { name: 'שלי' }).click(); // Still about both
  await expect(page.getByRole('heading', { name: 'נועה' })).toContainText('יואב');
  await expect(page.locator('.couple-time dd')).toHaveText(['2', /^\d+$/, /^\d+$/]);
  await expect(page.getByText('990 ימים בסך הכול')).toBeVisible();
  await expect(page.locator('.row', { hasText: '1,000 ימים ביחד' })).toContainText('בעוד 10 ימים');
  const way = [/^שנתיים ביחד/, /^500 ימים/, /^שנה ביחד/, /^300 ימים/, /^החוויה הראשונה ביומן/];
  await expect(page.locator('.list .row')).toHaveText(way);
  await expect(page.locator('.couple-numbers dd')).toHaveText(['2', '1', '1']);
  await expect(page.getByText('ניתוק')).toHaveCount(0);

  await page.getByRole('link', { name: 'עריכת השמות והתאריך' }).click();
  await expect(page).toHaveURL(/\/settings\/account$/);
  await expect(page.getByLabel('השם שלך')).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('link', { name: /ניתוק ומחיקה/ }).click();
  await page.getByRole('button', { name: 'ניתוק היומן הזוגי' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'ניתוק' }).click();
  // First, since it goes away by itself after two seconds
  await expect(page.getByRole('status').filter({ hasText: 'היומן הזוגי נותק' })).toBeVisible();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByText('הזמינו את בן/בת הזוג')).toBeVisible(); // A journal of one again
  await expect(page.getByRole('status').filter({ hasText: 'ניתקת את היומן המשותף' })).toBeVisible(); // Stays, with the copy
  await page.goto('/couple');
  await expect(page.getByRole('button', { name: 'יצירת קוד הזמנה' })).toBeVisible();
  await expect(page.getByLabel('הקוד שקיבלת')).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByRole('heading', { level: 1, name: 'הגדרות' })).toBeVisible();
  await expect(page.getByText('אזור רגיש')).toHaveCount(0);
});

test('"us" with no date yet asks when it all started', async ({ page, couple, client }) => {
  await client.ok(couple.noa.cookie, 'PATCH', '/couple', { relationshipStart: null });
  await page.goto('/couple');
  await page.getByRole('link', { name: 'מתי הכול התחיל?' }).click();
  await page.getByLabel(/מתי התחלתם להיות יחד/).fill(day());
  await page.getByRole('button', { name: 'שמירה' }).click();
  await expect(page.getByRole('status')).toHaveText('נשמר');
  await page.goto('/couple');
  await expect(page.locator('.couple-time dd')).toHaveText(['0', '0', '0']);
  await expect(page.locator('.row', { hasText: '100 ימים ביחד' })).toContainText('בעוד 100 ימים');
  await expect(page.getByText('הדרך שלנו')).toHaveCount(0);
});

test('what I wrote alone before we were connected: said once, with the way to share it', async ({
  page,
  user,
  newUser,
  client,
}) => {
  await client.createMemory(user, user.spaceId, { title: 'לפני שהכרנו את היומן' });
  await client.pair(user, await newUser('יואב'));
  await page.goto('/');
  const notice = page.getByRole('status').filter({ hasText: 'שכתבת לפני החיבור' });
  await expect(notice).toContainText('חוויה אחת שכתבת לפני החיבור נשארה ביומן האישי שלך');
  await notice.getByRole('button', { name: 'הבנתי' }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('שכתבת לפני החיבור')).toHaveCount(0);
});
