import { day, expect, test } from './fixtures.js';

const chatOf = (page) => {
  const chat = page.getByRole('region', { name: 'הצ׳אט של היומן' });
  return {
    chat,
    log: chat.getByRole('log'),
    async say(text) {
      await chat.getByLabel('מה לעשות ביומן?').fill(text);
      await chat.getByRole('button', { name: 'שליחה' }).click();
    },
    press: (name) => chat.getByRole('button', { name }).click(),
  };
};
const eventsOf = (client, { noa, spaceId }) => client.ok(noa.cookie, 'GET', `/spaces/${spaceId}/events`);

test('the chat stands between the memories and the calendar, and sets, moves and cancels events', async ({
  page,
  couple,
  client,
}) => {
  await page.goto('/');
  const { chat, log, say, press } = chatOf(page);
  const memories = page.getByRole('region', { name: 'איך מתחילים' }); // Where they will be
  await expect(memories).toBeVisible();
  const { y, height } = await chat.boundingBox();
  expect(y).toBeGreaterThan((await memories.boundingBox()).y);
  expect(y + height).toBeLessThanOrEqual((await page.locator('.calendar-block').boundingBox()).y);

  await say('תקבע סרט מחר');
  await expect(log).toContainText('נקבע למחר.');
  await expect(page.locator('.calendar-block').getByText('סרט').first()).toBeVisible();
  expect(await eventsOf(client, couple)).toMatchObject([{ title: 'סרט', type: 'date', date: day(1), yearly: false }]);

  await say('תעביר את הסרט');
  await expect(log).toContainText('לאיזה יום להעביר');
  await say('לעוד שבוע');
  await expect.poll(async () => (await eventsOf(client, couple))[0].date).toBe(day(7));

  await say('תמחק את הסרט');
  await press('כן, לבטל');
  await expect(log).toContainText('בוטל, ועבר לסל המחזור.');
  expect(await eventsOf(client, couple)).toEqual([]);
  await press('להחזיר');
  await expect(log).toContainText('האירוע חזר ליומן.');
  expect(await eventsOf(client, couple)).toHaveLength(1);

  await chat.getByRole('button', { name: 'סגירת השיחה' }).click();
  await expect(log).toHaveCount(0);
});

test('an idea is chosen in the chat, and gets a day', async ({ page, couple, client }) => {
  await page.goto('/');
  const { chat, log, say } = chatOf(page);
  await chat.getByRole('button', { name: 'רעיון לדייט' }).click();
  const idea = log.locator('.chat-idea').first();
  const title = await idea.textContent();
  await idea.click();
  await expect(log).toContainText('מתי לקבוע');
  await say('מחר');
  await expect(log).toContainText('נקבע למחר.');
  expect(await eventsOf(client, couple)).toMatchObject([{ title, type: 'date', date: day(1) }]);
});

test('a sentence about yesterday opens a memory with its words, and an unknown one gets examples', async ({
  page,
  couple,
}) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/');
  const { log, say } = chatOf(page);
  await say('אני אוהב אותך');
  await expect(log).toContainText('לא הצלחתי להבין');
  await say('אתמול היינו בים והיה מהמם');
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await expect(dialog.getByLabel('מתי?')).toHaveValue(day(-1));
  await expect(dialog.getByText('אתמול היינו בים והיה מהמם')).toBeVisible();
});

test('in the personal journal what is set stays private, until it is shared', async ({ page, couple, client }) => {
  await page.goto('/');
  await page.locator('.space-switch:visible').getByRole('button', { name: 'שלי' }).click();
  const { log, say, press } = chatOf(page);
  await say('דייט מחר');
  await expect(log).toContainText('נקבע למחר.');
  expect(await eventsOf(client, couple)).toEqual([]);
  await press('לשתף ביומן הזוגי');
  await expect(log).toContainText('שותף');
  expect(await eventsOf(client, couple)).toMatchObject([{ title: 'דייט' }]);

  await say('תבטל את הדייט');
  await expect(log).toContainText('הוא יימחק גם מהיומן הזוגי');
});

test('an event that returns is set in one sentence, once, with every week in the calendar', async ({
  page,
  couple,
  client,
}) => {
  await page.goto('/');
  const { log, say } = chatOf(page);
  await say('תקבע חוג ריקוד מחר כל שבוע');
  await expect(log).toContainText('נקבע למחר, ומשם כל שבוע.');
  expect(await eventsOf(client, couple)).toMatchObject([{ title: 'חוג ריקוד', date: day(1), repeat: 'weekly' }]);
});

test('an hour and a holiday are set in a sentence each, and an hour that was guessed is corrected in a press', async ({
  page,
  couple,
  client,
}) => {
  await page.goto('/');
  const { log, say, press } = chatOf(page);
  await say('קניות מחר ב-18:00');
  await expect(log).toContainText('נקבע למחר ב־18:00.');
  await say('פגישה מחר ב-8');
  await press('לא, ב־20:00');
  await expect(log).toContainText('עבר ל־20:00.');
  await say('סרט מחר ב-9'); // In the evening, of course
  await expect(log).toContainText('נקבע למחר ב־21:00.');
  await say('חופשה באילת מ-3 עד 7 בפברואר');
  await expect(log).toContainText(/נקבע מ.* עד יום .*7 בפברואר/);
  const events = await eventsOf(client, couple);
  expect(
    events
      .map(({ title, time }) => [title, time])
      .slice(0, 3)
      .sort(),
  ).toEqual([
    ['סרט', '21:00'],
    ['פגישה', '20:00'],
    ['קניות', '18:00'],
  ]);
  expect(events[3].date.slice(5)).toBe('02-03');
  expect(events[3].endDate.slice(5)).toBe('02-07');
  await say('מתי הקניות?');
  await expect(log).toContainText('קניות: מחר ב־18:00.');
});

test('a typed "כן" answers the chat, and "לא" leaves everything', async ({ page, couple, client }) => {
  const { noa, spaceId } = couple;
  await client.ok(noa.cookie, 'POST', `/spaces/${spaceId}/events`, { type: 'other', title: 'קונצרט', date: day(5) });
  const events = async () => (await client.ok(noa.cookie, 'GET', `/spaces/${spaceId}/events`)).length;
  await page.goto('/');
  const { log, say } = chatOf(page);
  await say('בטל את הקונצרט');
  await expect(log).toContainText('לבטל את האירוע?');
  await say('לא');
  await expect(log).toContainText('הכול נשאר כמו שהיה');
  await expect(log.getByRole('button', { name: 'כן, לבטל' })).toHaveCount(0);
  expect(await events()).toBe(1);
  await say('בטל את הקונצרט');
  await expect(log.getByRole('button', { name: 'כן, לבטל' })).toBeVisible();
  await say('כן');
  await expect(log).toContainText('בוטל, ועבר לסל המחזור');
  expect(await events()).toBe(0);
});
