import { expect, test } from './fixtures.js';

// From my journal to ours, and back.

const openForm = async (page, id) => {
  await page.goto(`/memories/${id}`);
  await page.getByRole('button', { name: 'עריכה' }).click();
  return page.getByRole('dialog');
};

test('what I shared by mistake comes back: at once with "ביטול", and later from its form', async ({
  page,
  couple,
  client,
}) => {
  const { noa, yoav, spaceId } = couple;
  const memory = await client.createMemory(noa, noa.spaceId, { title: 'מתנה סודית' });
  const theirs = async () =>
    (await client.ok(yoav.cookie, 'GET', `/spaces/${spaceId}/memories`)).map(({ title }) => title);
  await page.goto('/');
  await page.locator('.space-switch:visible').getByRole('button', { name: 'שלי' }).click();

  let form = await openForm(page, memory.id);
  await form.getByLabel('איפה?').fill('בארון');
  await expect(form.getByRole('button', { name: 'שיתוף ביומן הזוגי' })).toBeDisabled(); // Not saved yet
  await expect(form.getByText('קודם שומרים את השינויים')).toBeVisible();
  await form.getByLabel('איפה?').fill('');
  await form.getByRole('button', { name: 'שיתוף ביומן הזוגי' }).click();
  await expect(page.getByText('שותף ביומן הזוגי')).toBeVisible();
  expect(await theirs()).toEqual(['מתנה סודית']);
  await page.getByRole('status').getByRole('button', { name: 'ביטול' }).click();
  await expect(page.getByText('השיתוף בוטל')).toBeVisible();
  expect(await theirs()).toEqual([]);

  form = await openForm(page, memory.id);
  await form.getByRole('button', { name: 'שיתוף ביומן הזוגי' }).click();
  await expect(page.getByText('שותף ביומן הזוגי')).toBeVisible();

  // From our journal, where its page then has nothing to show
  await page.goto('/');
  await page.locator('.space-switch:visible').getByRole('button', { name: 'שלנו' }).click();
  form = await openForm(page, memory.id);
  await form.getByRole('button', { name: 'להחזיר ליומן שלי בלבד' }).click();
  const sure = page.getByRole('alertdialog');
  await expect(sure).toContainText('ולא יואב');
  await sure.getByRole('button', { name: 'להחזיר אליי' }).click();
  await expect(page.getByText('חזר ליומן שלך, ורק לך')).toBeVisible();
  await expect(page).toHaveURL(/\/memories$/);
  expect(await theirs()).toEqual([]);

  // What the partner wrote isn't mine to take
  const his = await client.createMemory(yoav, spaceId, { title: 'של יואב' });
  form = await openForm(page, his.id);
  await expect(form.getByRole('button', { name: 'שמירה' })).toBeVisible();
  await expect(form.getByRole('button', { name: 'להחזיר ליומן שלי בלבד' })).toHaveCount(0);
});
