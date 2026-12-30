import { expect, test } from './fixtures.js';

// What is being written anywhere in the journal survives a refresh, and goes when it's saved or left on purpose.

test('an event in the middle of writing is there after a refresh, and gone once it is left on purpose', async ({
  page,
  couple,
}) => {
  expect(couple.spaceId).toBeTruthy();
  const open = () =>
    page.locator('.calendar-block').getByRole('button', { name: '+ אירוע', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'אירוע חדש' });
  const name = dialog.getByLabel('שם האירוע');
  await page.goto('/');
  await open();
  await name.fill('חתונה של דנה');
  await dialog.getByLabel('הערות (לא חובה)').fill('להזמין בייביסיטר');
  await page.reload();
  await open();
  await expect(name).toHaveValue('חתונה של דנה');
  await expect(dialog.getByLabel('הערות (לא חובה)')).toHaveValue('להזמין בייביסיטר');
  await expect(dialog.getByText(/ממשיכים מהטיוטה/)).toBeVisible();

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'לצאת בלי לשמור' }).click();
  await open();
  await expect(name).toHaveValue('');
});

test('an answer to the question of the day and a comment stay where they were written', async ({
  page,
  couple,
  client,
}) => {
  const { noa, spaceId } = couple;
  const memory = await client.createMemory(noa, spaceId, { title: 'ערב' });
  await page.goto('/');
  const card = page.locator('.question-today');
  await card.getByRole('button', { name: /לכתוב את התשובה שלי/ }).click();
  await card.getByLabel('התשובה שלך').fill('תשובה ארוכה שלקח זמן לכתוב');
  await page.goto(`/memories/${memory.id}`);
  const comment = page.getByRole('textbox', { name: 'תגובה', exact: true });
  await comment.fill('איזה ערב זה היה');
  await page.goto('/');
  await expect(card.getByLabel('התשובה שלך')).toHaveValue('תשובה ארוכה שלקח זמן לכתוב');
  await card.getByRole('button', { name: 'שליחה' }).click();
  await expect(card.getByText('תשובה ארוכה שלקח זמן לכתוב')).toBeVisible();

  await page.goto(`/memories/${memory.id}`);
  await expect(comment).toHaveValue('איזה ערב זה היה');
  await page.getByRole('button', { name: 'שליחה', exact: true }).click();
  await expect(page.locator('.comment', { hasText: 'איזה ערב זה היה' })).toBeVisible();
  await page.reload();
  await expect(page.locator('.comment', { hasText: 'איזה ערב זה היה' })).toBeVisible();
  await expect(comment).toHaveValue('');
});

test('the shared journal in an old copy waits for a choice, and goes to my own journal', async ({
  page,
  couple,
  user,
  client,
  baseURL,
}) => {
  // Someone on their own now, with a copy from when they were a couple
  await client.createMemory(couple.noa, couple.spaceId, { title: 'הזיכרון המשותף' });
  const copy = await fetch(`${baseURL}/api/users/me/export`, { headers: { cookie: couple.noa.cookie } });
  const [name, value] = user.cookie.split('=');
  await page.context().addCookies([{ name, value, url: baseURL, httpOnly: true, sameSite: 'Lax' }]);
  await page.goto('/settings/data');
  const card = page.locator('#restore');
  const buffer = Buffer.from(await copy.arrayBuffer());
  await card.getByLabel('קובץ העותק').setInputFiles({ name: 'copy.zip', mimeType: 'application/zip', buffer });
  await card.getByRole('button', { name: 'שחזור מהעותק' }).click();
  await expect(card.getByRole('group', { name: 'היומן המשותף שבעותק' })).toContainText(/(נועה ויואב|יואב ונועה)/);
  await card.getByRole('button', { name: /ליומן האישי שלי/ }).click();
  await expect(card.getByRole('status')).toContainText('חזרו ליומן: חוויה אחת.');
});

test('a kept comment\'s "send" appears where it stays, not above the comments that are still coming', async ({
  page,
  couple,
  client,
}) => {
  const memory = await client.createMemory(couple.noa, couple.spaceId, { title: 'ערב' });
  await page.goto(`/memories/${memory.id}`);
  await page.getByRole('textbox', { name: 'תגובה', exact: true }).fill('איזה ערב זה היה');
  // The comments come a little late, as on a slow phone; where "send" is in every frame it can be pressed
  await page.route('**/api/social/memories/*/comments*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.fallback();
  });
  await page.addInitScript(() => {
    window.seen = [];
    const look = () => {
      const send = document.querySelector('.comment-form button:not([type="button"])');
      if (send && !send.disabled && send.checkVisibility({ visibilityProperty: true }))
        window.seen.push(Math.round(send.getBoundingClientRect().top + window.scrollY));
      else if (send)
        window.notYet = `${send.disabled ? 'disabled' : ''} ${send.checkVisibility({ visibilityProperty: true })}`;
      if (!window.stopLooking) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto('/');
  await page.goto(`/memories/${memory.id}`);
  await expect(page.getByText('עוד אין תגובות.')).toBeVisible();
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));
  await page.evaluate(() => (window.stopLooking = true));
  const seen = await page.evaluate(() => window.seen);
  expect(seen.length, await page.evaluate(() => window.notYet ?? 'never there')).toBeGreaterThan(0);
  expect(new Set(seen)).toEqual(new Set([seen.at(-1)]));
});

test('under a memory\'s comments, "previous changes" appears where it stays', async ({ page, couple, client }) => {
  const memory = await client.createMemory(couple.noa, couple.spaceId, { title: 'ערב' });
  await page.route('**/api/social/memories/*/comments*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.fallback();
  });
  await page.addInitScript(() => {
    window.seen = [];
    const look = () => {
      const button = [...document.querySelectorAll('.memory-history button')].find((b) =>
        b.textContent.includes('שינויים קודמים'),
      );
      if (button?.checkVisibility({ visibilityProperty: true }))
        window.seen.push(Math.round(button.getBoundingClientRect().top + window.scrollY));
      if (!window.stopLooking) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto(`/memories/${memory.id}`);
  await expect(page.getByText('עוד אין תגובות.')).toBeVisible();
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));
  await page.evaluate(() => (window.stopLooking = true));
  const seen = await page.evaluate(() => window.seen);
  expect(seen.length).toBeGreaterThan(0);
  expect(new Set(seen)).toEqual(new Set([seen.at(-1)]));
});
