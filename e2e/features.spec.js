import { expect, test } from './fixtures.js';

const ALL_ON = { stories: true, tags: true, explore: true };

/** From here on the server says these parts of the community are off. */
const switchOff = (page, ...off) =>
  page.route('**/api/auth/config', (route) =>
    route.fulfill({
      json: {
        googleClientId: null,
        aiAvailable: false,
        features: { ...ALL_ON, ...Object.fromEntries(off.map((name) => [name, false])) },
      },
    }),
  );

test('what is switched off in the community has no way in, and the rest stays', async ({ page, user, client }) => {
  const own = (path) => `/spaces/${user.spaceId}${path}`;
  const { handle } = await client.ok(user.cookie, 'PATCH', own('/profile'), { visibility: 'public' });
  const title = `שקיעה ${handle}`; // In explore, everyone's memories show together
  const memory = await client.createMemory(user, user.spaceId, { title });
  await client.ok(user.cookie, 'PATCH', own(`/memories/${memory.id}/visibility`), { visibility: 'public' });

  const post = page.getByRole('link', { name: title });
  const explore = page.getByRole('tab', { name: 'גילוי' });
  const newStory = page.getByRole('button', { name: /סטורי/ });
  const search = page.getByRole('searchbox', { name: 'חיפוש פרופילים' });
  const tagged = page.getByRole('tab', { name: 'תויגו' });
  const tag = page.getByRole('button', { name: 'תיוג', exact: true });

  // Everything is on.
  await page.goto('/feed?tab=explore');
  await expect(post).toBeVisible();
  await expect(explore).toBeVisible();
  await expect(newStory.first()).toBeVisible();
  await expect(search.first()).toBeVisible();
  await page.goto(`/u/${handle}`);
  await expect(tagged).toBeVisible();
  await page.goto(`/m/${memory.id}`);
  await expect(tag).toBeVisible();

  // Everything is off: the feed is of who we follow only, and nothing says what is missing.
  await switchOff(page, 'stories', 'tags', 'explore');
  await page.goto('/feed?tab=explore');
  await expect(post).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(0);
  await expect(newStory).toHaveCount(0);
  await expect(search).toHaveCount(0);
  await page.goto(`/u/${handle}`);
  await expect(page.getByText(title)).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(0);
  await page.goto(`/m/${memory.id}`);
  await expect(page.getByRole('button', { name: 'עריכה' })).toBeVisible();
  await expect(tag).toHaveCount(0);
  await page.goto('/notifications');
  await expect(page.getByText('כשמישהו יעקוב, יאהב או יגיב')).toBeVisible();
  await page.goto('/privacy');
  await expect(page.getByText('חוויות משותפות')).toBeVisible();
  await expect(page.getByText(/סטורי|תיוג/)).toHaveCount(0);
  await page.goto('/more');
  await expect(page.getByRole('link', { name: 'קהילה' }).first()).toBeVisible();
  await expect(page.getByText(/סטורי|תיוג|שכדאי להכיר/)).toHaveCount(0);
});

test('without explore, a story has no one to recommend or tag', async ({ page, user }) => {
  expect(user.spaceId).toBeTruthy();
  const open = async () => {
    await page.goto('/feed');
    await page.getByRole('button', { name: 'סטורי', exact: true }).click();
    await page.getByText('עוקבים וכולם').click();
  };
  const recommend = page.getByRole('radio', { name: 'המלצה' });
  const tagging = page.getByText('תיוג (מופיע אחרי שהמתויגים מאשרים)');
  await open();
  await expect(recommend).toBeVisible();
  await expect(tagging).toBeVisible();

  await switchOff(page, 'explore');
  await open();
  await expect(page.getByRole('radio', { name: 'טקסט' })).toBeVisible();
  await expect(recommend).toHaveCount(0);
  await expect(tagging).toHaveCount(0);
});

test('the community page comes in without moving: its tabs appear where they stay', async ({ page, user }) => {
  expect(user.spaceId).toBeTruthy();
  // The profile comes a little late, as on a slow phone
  await page.route('**/api/spaces/*/profile', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.fallback();
  });
  await page.addInitScript(() => {
    window.seen = [];
    const look = () => {
      const tabs = document.querySelector('.feed-tabs');
      if (tabs?.checkVisibility({ visibilityProperty: true }))
        window.seen.push(Math.round(tabs.getBoundingClientRect().top + window.scrollY));
      if (!window.stopLooking) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto('/feed');
  await expect(page.locator('.stories-bar')).toBeVisible();
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));
  await page.evaluate(() => (window.stopLooking = true));
  const seen = await page.evaluate(() => window.seen);
  expect(seen.length).toBeGreaterThan(0);
  expect(new Set(seen)).toEqual(new Set([seen.at(-1)]));
});
