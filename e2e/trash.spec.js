import { day, expect, test } from './fixtures.js';

const titles = async (client, { noa, spaceId }, kind) =>
  (await client.ok(noa.cookie, 'GET', `/spaces/${spaceId}/${kind}`)).map((item) => item.title);

test('a deleted memory comes back with "ביטול", right after deleting', async ({ page, couple, client }) => {
  const memory = await client.createMemoryWithPhoto(couple.noa, couple.spaceId, { title: 'טיול לים' });
  await page.goto(`/memories/${memory.id}`);
  await page.getByRole('button', { name: 'עריכה' }).click();
  await page.getByRole('dialog', { name: 'עריכת חוויה' }).getByRole('button', { name: 'מחיקה' }).click();
  const ask = page.getByRole('alertdialog', { name: 'להעביר לסל המחזור?' });
  await expect(ask).toContainText('אפשר לשחזר במשך 30 יום.');
  await ask.getByRole('button', { name: 'מחיקה' }).click();

  const toast = page.getByRole('status').filter({ hasText: 'החוויה עברה לסל המחזור' });
  await expect(toast).toBeVisible();
  await expect(page).toHaveURL(/\/memories$/);
  expect(await titles(client, couple, 'memories')).toEqual([]);
  await toast.getByRole('button', { name: 'ביטול' }).click();
  await expect(page.locator('.timeline .memory', { hasText: 'טיול לים' })).toBeVisible();
  await expect(toast).toBeHidden();
});

test('the partner finds what was deleted in the trash: restores one, and deletes for good only what they wrote', async ({
  page,
  couple,
  client,
  openAs,
}) => {
  const { noa, yoav, spaceId } = couple;
  const { id } = await client.createMemoryWithPhoto(noa, spaceId, { title: 'פיקניק' });
  const event = await client.ok(yoav.cookie, 'POST', `/spaces/${spaceId}/events`, {
    title: 'קונצרט',
    type: 'date',
    date: day(5),
    yearly: false,
  });
  await client.ok(noa.cookie, 'DELETE', `/spaces/${spaceId}/memories/${id}`);
  await page.goto('/events');
  await page.getByRole('button', { name: /קונצרט/ }).click();
  await page.getByRole('dialog', { name: 'עריכת אירוע' }).getByRole('button', { name: 'מחיקת האירוע' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'מחיקה' }).click();
  await expect(page.getByRole('button', { name: /קונצרט/ })).toBeHidden();

  const his = await openAs(yoav);
  await his.goto('/settings');
  await his.getByRole('link', { name: /סל המחזור/ }).click();
  await expect(his.getByRole('heading', { level: 1, name: 'סל המחזור' })).toBeVisible();
  const row = (title) => his.locator('.trash-row', { hasText: title });
  await expect(row('פיקניק')).toContainText('נמחק על ידי נועה · יימחק לצמיתות בעוד 30 ימים');
  await expect(row('פיקניק').getByRole('button', { name: 'מחיקה לצמיתות' })).toHaveCount(0); // Only its writer can

  await row('פיקניק').getByRole('button', { name: 'שחזור' }).click();
  await expect(row('פיקניק')).toBeHidden();
  expect(await titles(client, couple, 'memories')).toEqual(['פיקניק']);

  await row('קונצרט').getByRole('button', { name: 'מחיקה לצמיתות' }).click();
  const ask = his.getByRole('alertdialog', { name: 'למחוק לצמיתות את "קונצרט"?' });
  await ask.getByRole('button', { name: 'מחיקה לצמיתות' }).click();
  await expect(his.getByText('הסל ריק. מה שנמחק מחכה כאן 30 יום.')).toBeVisible();
  const gone = await client.api(noa.cookie, 'POST', `/spaces/${spaceId}/events/${event.id}/restore`);
  expect(gone.status).toBe(404);
});

test('the partner deletes our shared idea: it waits in the trash, and its writer brings it back', async ({
  page,
  couple,
  client,
  openAs,
}) => {
  const { noa, yoav, spaceId } = couple;
  await client.ok(noa.cookie, 'POST', `/spaces/${spaceId}/ideas`, { category: 'dates', text: 'ערב פיצה בבית' });

  const his = await openAs(yoav);
  await his.goto('/ideas');
  const idea = his.locator('.row', { hasText: 'ערב פיצה בבית' });
  await idea.getByRole('button', { name: 'מחיקה' }).click();
  await expect(his.getByRole('status').filter({ hasText: 'הרעיון עבר לסל המחזור' })).toBeVisible();
  await expect(idea).toBeHidden();

  await page.goto('/trash');
  const row = page.locator('.trash-row', { hasText: 'ערב פיצה בבית' });
  await expect(row).toContainText('נמחק על ידי יואב');
  await row.getByRole('button', { name: 'שחזור' }).click();
  await expect(row).toBeHidden();
  const texts = (await client.ok(noa.cookie, 'GET', `/spaces/${spaceId}/ideas`)).map((i) => i.text);
  expect(texts).toEqual(['ערב פיצה בבית']);
});
