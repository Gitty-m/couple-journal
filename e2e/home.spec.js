import { day, expect, test } from './fixtures.js';

test('our space: the title, then all our memories at a glance, then the calendar', async ({ page, couple, client }) => {
  const { noa, spaceId } = couple;
  const photoIds = [];
  for (let i = 0; i < 4; i++) photoIds.push((await client.uploadPhoto(noa, spaceId)).id);
  await client.createMemory(noa, spaceId, { title: 'טיול בצפון', photoIds });
  await client.createMemory(couple.yoav, spaceId, { title: 'קפה' });
  await client.ok(noa.cookie, 'POST', `/spaces/${spaceId}/events`, {
    title: 'דייט',
    type: 'date',
    date: day(),
    yearly: false,
  });
  await page.goto('/');

  const title = page.getByRole('heading', { level: 1, name: 'המרחב שלנו' });
  const mosaic = page.getByRole('region', { name: 'כל החוויות' });
  const calendar = page.getByRole('heading', { name: 'לוח השנה שלנו' });
  await expect(page.getByText(/ימים ביחד, מאז 14 ביוני 2019/)).toBeVisible();
  const trip = mosaic.getByRole('link', { name: /^טיול בצפון/ });
  const coffee = mosaic.getByRole('link', { name: /^קפה/ });
  await expect(coffee).toBeVisible();
  const tops = await Promise.all([title, mosaic, calendar].map(async (part) => (await part.boundingBox()).y));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  await expect(page.locator('.calendar-block').getByText('דייט').first()).toBeVisible();

  // More photos, a larger tile
  const area = async (tile) => {
    const { width, height } = await tile.boundingBox();
    return width * height;
  };
  expect(await area(trip)).toBeGreaterThan(3 * (await area(coffee)));
  await trip.click();
  await expect(page).toHaveURL(/\/memories\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'טיול בצפון' })).toBeVisible();
});

test('a new journal offers the two things to begin with, and building it from the photos', async ({ page, user }) => {
  expect(user.spaceId).toBeTruthy();
  await page.goto('/');
  const start = page.getByRole('region', { name: 'איך מתחילים' });
  await start.getByRole('link', { name: 'להזמין בן או בת זוג' }).click();
  await expect(page.getByRole('button', { name: 'יצירת קוד הזמנה' })).toBeVisible();
  await page.goBack();
  await start.getByRole('link', { name: 'היומן יכול להיבנות מהן' }).click();
  await expect(page).toHaveURL(/\/memories\/import$/);
  await page.goBack();

  await start.getByRole('button', { name: 'לכתוב חוויה ראשונה' }).click();
  const form = page.getByRole('dialog', { name: 'חוויה חדשה' });
  await form.getByLabel('מה עשיתם?').fill('הפיקניק הראשון');
  await form.getByRole('button', { name: 'שמירה' }).click();
  await expect(page.getByRole('region', { name: 'כל החוויות' })).toContainText('הפיקניק הראשון');
  await expect(start).toBeHidden();
  await expect(page.getByText('הזמינו את בן/בת הזוג')).toBeVisible(); // Still waits, in its quiet place
});

test('an empty journal of two has nobody to invite', async ({ page, couple }) => {
  expect(couple.spaceId).toBeTruthy();
  await page.goto('/');
  const start = page.getByRole('region', { name: 'איך מתחילים' });
  await expect(start.getByRole('button', { name: 'לכתוב חוויה ראשונה' })).toBeVisible();
  await expect(start.getByRole('link', { name: 'להזמין בן או בת זוג' })).toHaveCount(0);
});

test('a memory from this day a year ago waits between the memories and the calendar, and only on its day', async ({
  page,
  couple,
  client,
}) => {
  // Both are from 1 May 2025, as the client makes them
  await client.createMemory(couple.yoav, couple.spaceId, { title: 'בלי תמונה' });
  await client.createMemoryWithPhoto(couple.yoav, couple.spaceId, { title: 'טיול בצפון' });

  await page.clock.setFixedTime('2026-05-02T09:00:00Z');
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'כל החוויות' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.today-strip')).toHaveCount(0);

  await page.clock.setFixedTime('2026-05-01T09:00:00Z');
  await page.reload();
  const strip = page.getByRole('link', { name: 'היום לפני שנה טיול בצפון' });
  await expect(strip).toBeVisible();
  const mosaic = await page.getByRole('region', { name: 'כל החוויות' }).boundingBox();
  const calendar = await page.locator('.calendar-block').boundingBox();
  const { y, height } = await strip.boundingBox();
  expect(y).toBeGreaterThanOrEqual(mosaic.y + mosaic.height);
  expect(y + height).toBeLessThanOrEqual(calendar.y);

  await strip.click();
  await expect(page.getByRole('heading', { level: 1, name: 'טיול בצפון' })).toBeVisible();
});

test('a date that has just passed asks how it was, and becomes a memory; "not this time" is for both', async ({
  page,
  couple,
  client,
  openAs,
}) => {
  const addEvent = (title, date) =>
    client.ok(couple.yoav.cookie, 'POST', `/spaces/${couple.spaceId}/events`, {
      title,
      type: 'date',
      date,
      yearly: false,
    });
  await addEvent('ארוחת ערב', day(-1));
  await addEvent('סרט', day(-3));
  const strip = page.locator('.today-strip');
  const dialog = page.getByRole('dialog', { name: 'חוויה חדשה' });

  // In the personal journal, what was both of theirs is offered to both
  await page.goto('/');
  await page.locator('.space-switch:visible').getByRole('button', { name: 'שלי' }).click();
  await expect(strip).toContainText('ארוחת ערב');
  await strip.getByRole('button', { name: /^לתעד/ }).click();
  await expect(dialog.getByLabel('מה עשיתם?')).toHaveValue('ארוחת ערב');
  await expect(dialog.getByLabel('מתי?')).toHaveValue(day(-1));
  await expect(dialog.getByLabel('לשתף גם ביומן הזוגי')).toBeChecked();
  await page.keyboard.press('Escape'); // Nothing was changed, so nothing is asked
  await expect(dialog).toBeHidden();

  await strip.getByRole('button', { name: /^לתעד/ }).click();
  await dialog.getByRole('button', { name: 'שמירה' }).click();
  await expect(dialog).toBeHidden();
  const [memory] = await client.ok(couple.yoav.cookie, 'GET', `/spaces/${couple.spaceId}/memories`);
  expect(memory).toMatchObject({ title: 'ארוחת ערב', date: day(-1), eventId: expect.any(String) });

  // The one before it takes its place
  await expect(strip).toContainText('סרט');
  await strip.getByRole('button', { name: 'לא הפעם' }).click();
  await expect(strip).toHaveCount(0);

  for (const person of [page, await openAs(couple.yoav)]) {
    await person.goto('/');
    await expect(person.getByRole('heading', { level: 1, name: /המרחב/ })).toBeVisible();
    await person.waitForLoadState('networkidle');
    await expect(person.locator('.today-strip')).toHaveCount(0);
  }
});

test('a milestone that is close is announced, and "us" remembers the first memory', async ({
  page,
  couple,
  client,
}) => {
  const memory = await client.createMemory(couple.yoav, couple.spaceId, { title: 'הפיקניק הראשון' }); // 1 May 2025
  const strip = page.locator('.today-strip');

  // Together since 14 June 2019: 2,500 days on 18 April 2026
  await page.clock.setFixedTime('2026-04-08T09:00:00Z');
  await page.goto('/');
  await expect(strip).toContainText('2,500 ימים ביחד');
  await expect(strip).toContainText('בעוד 10 ימים');
  await page.clock.setFixedTime('2026-05-01T09:00:00Z');
  await page.reload();
  await expect(strip).toContainText('היום לפני שנה');

  await page.clock.setFixedTime('2026-04-18T09:00:00Z');
  await page.reload();
  await expect(strip).toContainText('היום!');
  await strip.click();
  await expect(page.getByRole('heading', { level: 1, name: 'אנחנו' })).toBeVisible();
  await page.getByRole('link', { name: /החוויה הראשונה ביומן/ }).click();
  await expect(page).toHaveURL(new RegExp(`/memories/${memory.id}$`));
  await expect(page.getByRole('heading', { level: 1, name: 'הפיקניק הראשון' })).toBeVisible();
});

test("nothing moves under a finger while the page comes in: the calendar's button appears where it stays", async ({
  page,
  couple,
  client,
}) => {
  await client.createMemory(couple.noa, couple.spaceId, { title: 'ערב' });
  // Each part answers at its own time, as on a slow phone
  const late = { '/memories': 250, '/questions/today': 500, '/news': 750 };
  await page.route('**/api/spaces/*/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const wait = Object.entries(late).find(([end]) => path.endsWith(end))?.[1];
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    await route.fallback();
  });
  // Where the button is in every frame in which it can be seen
  await page.addInitScript(() => {
    window.seen = [];
    const look = () => {
      const button = document.querySelector('.calendar-block .section-links .link-btn');
      if (button?.checkVisibility({ visibilityProperty: true, opacityProperty: false }))
        window.seen.push(Math.round(button.getBoundingClientRect().top + window.scrollY));
      if (!window.stopLooking) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto('/');
  await expect(page.locator('.question-today')).toBeVisible();
  await expect(page.locator('.chat')).toBeVisible();
  // The last part answers after 750 ms: a moment more, then look at what was seen
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 1500)));
  await page.evaluate(() => (window.stopLooking = true));
  const seen = await page.evaluate(() => window.seen);
  expect(seen.length).toBeGreaterThan(0);
  expect(new Set(seen)).toEqual(new Set([seen.at(-1)]));
});
