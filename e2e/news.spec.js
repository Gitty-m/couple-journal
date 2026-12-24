import { expect, test } from './fixtures.js';

test('what the partner added since I last looked waits on our home, until I say I saw it', async ({
  page,
  couple,
  client,
}) => {
  const { yoav, spaceId } = couple;
  // The first look starts the count: its answer comes before the partner adds anything
  await Promise.all([page.waitForResponse(/\/news$/), page.goto('/')]);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: /^חדש מ/ })).toHaveCount(0);

  const memory = await client.createMemory(yoav, spaceId, { title: 'שקיעה בחוף' });
  await client.ok(yoav.cookie, 'POST', `/spaces/${spaceId}/ideas`, { category: 'dates', text: 'ערב קריוקי' });
  await page.reload();
  const news = page.locator('.partner-news');
  await expect(news.getByRole('heading', { name: 'חדש מיואב' })).toBeVisible();
  await expect(news.getByRole('link')).toHaveText([/ערב קריוקי.*רעיון/, /שקיעה בחוף.*חוויה/]);
  await news.getByRole('link', { name: /שקיעה בחוף/ }).click();
  await expect(page).toHaveURL(new RegExp(`/memories/${memory.id}$`));

  await page.goto('/');
  await page.getByRole('button', { name: 'ראיתי' }).click();
  await expect(news).toBeHidden();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(news).toHaveCount(0);
});
