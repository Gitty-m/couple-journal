import { expect, test } from './fixtures.js';

// A story runs on its own animation (its progress bar), which the tests otherwise keep still
test.use({ reducedMotion: 'no-preference' });

/** Someone with a public profile, a public memory with a comment of theirs, and a story. */
async function makeNeighbor({ newUser, client }) {
  const neighbor = await newUser('רוני');
  const send = (method, path, body) => client.ok(neighbor.cookie, method, `/spaces/${neighbor.spaceId}${path}`, body);
  const profile = await send('PATCH', '/profile', { displayName: 'רוני', visibility: 'public' });
  const memory = await client.createMemory(neighbor, neighbor.spaceId, { title: 'ערב בעיר' });
  await send('PATCH', `/memories/${memory.id}/visibility`, { visibility: 'public' });
  await send('POST', '/comments', { memoryId: memory.id, text: 'תגובה לא נעימה' });
  await send('POST', '/stories', { kind: 'text', text: 'סטורי לא נעים', visibility: 'public' });
  return { memory, profile };
}

const reportDialog = (page, name) => page.getByRole('dialog', { name });

test('a memory, a comment, a story and a profile can be reported', async ({ page, user, newUser, client }) => {
  expect(user.spaceId).toBeTruthy();
  const { memory, profile } = await makeNeighbor({ newUser, client });

  await page.goto(`/m/${memory.id}`);
  await page.getByRole('article').getByRole('button', { name: 'דיווח' }).click();
  let dialog = reportDialog(page, 'דיווח על חוויה');
  await expect(dialog.getByRole('button', { name: 'שליחה' })).toBeDisabled(); // Not without a reason
  await dialog.getByText('פרטים אישיים של מישהו').click();
  await dialog.getByLabel('משהו שכדאי לדעת? (לא חובה)').fill('זו הכתובת שלי');
  const sent = page.waitForRequest((r) => r.url().endsWith('/reports'));
  await dialog.getByRole('button', { name: 'שליחה' }).click();
  expect((await sent).postDataJSON()).toEqual({
    targetType: 'memory',
    targetId: memory.id,
    reason: 'private_info',
    note: 'זו הכתובת שלי',
  });
  await expect(page.getByRole('status')).toHaveText('תודה, הדיווח התקבל');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/m/${memory.id}$`));

  // A comment, and its writer blocked with it
  await page.locator('.comment').getByRole('button', { name: 'דיווח' }).click();
  dialog = reportDialog(page, 'דיווח על תגובה');
  await dialog.getByText('פגיעה או הטרדה').click();
  await dialog.getByRole('button', { name: 'שליחה' }).click();
  await expect(dialog).toBeHidden();

  await page.goto(`/u/${profile.handle}`);
  // On a busy computer a story may be over before the test presses its button
  await page.addStyleTag({ content: '.story-seg-fill.run { animation-duration: 60s !important }' });
  await page.getByRole('button', { name: 'הסטוריז של רוני' }).click();
  const story = page.getByRole('dialog', { name: 'הסטורי של רוני' });
  await story.getByRole('button', { name: 'דיווח' }).click();
  dialog = reportDialog(page, 'דיווח על סטורי');
  await expect(story.locator('.story-seg-fill.run')).toHaveCSS('animation-play-state', 'paused'); // It waits
  await dialog.getByText('תוכן מיני').click();
  await dialog.getByRole('button', { name: 'שליחה' }).click();
  await expect(dialog).toBeHidden();
  await expect(story).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'דיווח' }).click();
  dialog = reportDialog(page, 'דיווח על פרופיל');
  await dialog.getByText('משהו אחר').click();
  await dialog.getByRole('checkbox', { name: 'גם לחסום את רוני' }).check();
  await dialog.getByRole('button', { name: 'שליחה' }).click();
  await expect(page).toHaveURL(/\/feed$/);
  await page.goto(`/u/${profile.handle}`);
  await expect(page.getByRole('heading', { name: 'הפרופיל לא נמצא' })).toBeVisible();
});

test('reporting a comment and blocking its writer takes away what they wrote', async ({
  page,
  user,
  newUser,
  client,
}) => {
  const mine = await client.createMemory(user, user.spaceId, { title: 'שקיעה' });
  await client.ok(user.cookie, 'PATCH', `/spaces/${user.spaceId}/memories/${mine.id}/visibility`, {
    visibility: 'link',
  });
  const [rude, kind] = [await newUser('גס'), await newUser('נחמד')];
  for (const [writer, text] of [
    [rude, 'משהו מעליב'],
    [kind, 'איזה יופי'],
  ])
    await client.ok(writer.cookie, 'POST', `/spaces/${writer.spaceId}/comments`, { memoryId: mine.id, text });

  await page.goto(`/m/${mine.id}`);
  await expect(page.getByRole('article').getByRole('button', { name: 'דיווח' })).toHaveCount(0); // It's ours
  await page.locator('.comment', { hasText: 'משהו מעליב' }).getByRole('button', { name: 'דיווח' }).click();
  const dialog = reportDialog(page, 'דיווח על תגובה');
  await dialog.getByText('פגיעה או הטרדה').click();
  await dialog.getByRole('checkbox', { name: /גם לחסום/ }).check();
  await dialog.getByRole('button', { name: 'שליחה' }).click();
  await expect(page.getByText('משהו מעליב')).toBeHidden();
  await expect(page.getByText('איזה יופי')).toBeVisible();
  await page.reload();
  await expect(page.getByText('איזה יופי')).toBeVisible();
  await expect(page.getByText('משהו מעליב')).toBeHidden();
});

test('a visitor who is not signed in has no reporting; what was hidden says so to its owners', async ({
  page,
  user,
  client,
  openAs,
}) => {
  const mine = await client.createMemory(user, user.spaceId, { title: 'שקיעה' });
  await client.ok(user.cookie, 'PATCH', `/spaces/${user.spaceId}/memories/${mine.id}/visibility`, {
    visibility: 'link',
  });
  const visitor = await openAs();
  await visitor.goto(`/m/${mine.id}`);
  await expect(visitor.getByText('שקיעה')).toBeVisible();
  await expect(visitor.getByRole('button', { name: 'דיווח' })).toHaveCount(0);

  // Hiding is done on the server's own computer (server/test/reports.test.js): here, only how it looks.
  await page.route(`**/api/social/memories/${mine.id}?**`, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), hidden: true } });
  });
  await page.goto(`/m/${mine.id}`);
  await expect(page.getByText('הוסתר מהקהילה בעקבות דיווח')).toBeVisible();
});
