import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';
import { fakeBrowser } from './helpers/pushBrowser.js';

// What the partner added since I last looked, and a notice on the phone for a browser that asked for it.
let app, client, pushService, newsService, a, b, couple;
let sent;
const browsers = new Map();

beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  ({ pushService } = await import('../src/services/push.service.js'));
  ({ newsService } = await import('../src/services/news.service.js'));
  pushService.transport = async (endpoint, init) => {
    sent.push({ endpoint, text: browsers.get(endpoint)?.read(init.body) });
    return { status: 201 };
  };
  a = await client.register('news-a', { name: 'נועה' });
  b = await client.register('news-b', { name: 'יואב' });
  couple = await client.pair(a, b);
});
afterAll(() => app.close());
beforeEach(() => {
  sent = [];
  newsService.forgetQuiet();
});

const news = (user, spaceId = couple.id) => client.ok(user.cookie, 'GET', `/spaces/${spaceId}/news`);
const seen = (user) => client.ok(user.cookie, 'POST', `/spaces/${couple.id}/news/seen`);

test('lists what the partner added since I last looked, newest first, and not what I added', async () => {
  expect(await news(a)).toMatchObject({ partnerName: 'יואב', count: 0, items: [] }); // nothing since we connected
  await client.createMemory(b, couple.id, { title: 'טיול בגליל' });
  await client.ok(b.cookie, 'POST', `/spaces/${couple.id}/ideas`, { category: 'dates', text: 'סדנת קרמיקה' });
  await client.createMemory(a, couple.id, { title: 'שלי' });
  const { count, items } = await news(a);
  expect(count).toBe(2);
  expect(items.map((i) => [i.kind, i.title])).toEqual([
    ['idea', 'סדנת קרמיקה'],
    ['memory', 'טיול בגליל'],
  ]);
  await seen(a);
  expect((await news(a)).count).toBe(0);

  // The personal journal has no partner; a stranger can't ask
  expect(await news(a, a.spaceId)).toEqual({ partnerName: null, count: 0, items: [] });
  const stranger = await client.register('news-stranger');
  expect((await client.api(stranger.cookie, 'GET', `/spaces/${couple.id}/news`)).status).toBe(404);
});

test('a notice goes only to the browsers that asked for the partner’s news, once in a while', async () => {
  const phone = fakeBrowser();
  const computer = fakeBrowser();
  for (const browser of [phone, computer]) {
    browsers.set(browser.subscription.endpoint, browser);
    await client.ok(a.cookie, 'POST', '/push/subscriptions', browser.subscription);
  }
  const ask = { endpoint: phone.subscription.endpoint };
  expect(await client.ok(a.cookie, 'POST', '/push/subscriptions/partner-news', ask)).toEqual({ partnerNews: false });
  await client.ok(a.cookie, 'PUT', '/push/subscriptions/partner-news', { ...ask, partnerNews: true });
  // Someone else's browser isn't theirs to change
  const other = await client.api(b.cookie, 'PUT', '/push/subscriptions/partner-news', { ...ask, partnerNews: false });
  expect(other.status).toBe(404);

  const memory = await client.createMemory(b, couple.id, { title: 'ערב סרט' });
  await client.createMemory(b, couple.id, { title: 'עוד אחת' }); // within the quiet time: no second notice
  await client.createMemory(a, couple.id, { title: 'של נועה' }); // b has no browser that asked
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0].endpoint).toBe(phone.subscription.endpoint);
  expect(JSON.parse(sent[0].text)).toMatchObject({
    body: 'יואב: חוויה חדשה, ערב סרט',
    url: `/memories/${memory.id}`,
    tag: 'partner-news',
  });

  newsService.forgetQuiet();
  await client.ok(b.cookie, 'POST', `/spaces/${couple.id}/events`, {
    type: 'date',
    title: 'קונצרט',
    date: '2027-05-01',
  });
  await expect.poll(() => sent.length).toBe(2);
  expect(JSON.parse(sent[1].text)).toMatchObject({ body: 'יואב: אירוע חדש, קונצרט', url: '/events' });
});

test('what the partner added right after we connected is news on my very first look', async () => {
  const c = await client.register('news-c', { name: 'דן' });
  const d = await client.register('news-d', { name: 'כרמל' });
  await client.createMemory(d, d.spaceId, { title: 'לפני' }); // before, in her own journal: not news
  const ours = await client.pair(c, d);
  await client.createMemory(d, ours.id, { title: 'אחרי' });
  const first = await client.ok(c.cookie, 'GET', `/spaces/${ours.id}/news`);
  expect(first).toMatchObject({ partnerName: 'כרמל', count: 1, items: [{ kind: 'memory', title: 'אחרי' }] });
});

test('what the partner brings from their own journal is news from the moment it is shared, and so is a comment', async () => {
  const e = await client.register('news-e', { name: 'שחר' });
  const f = await client.register('news-f', { name: 'גל' });
  const ours = await client.pair(e, f);
  const get = async () => (await client.ok(e.cookie, 'GET', `/spaces/${ours.id}/news`)).items;
  const old = await client.createMemory(f, f.spaceId, { title: 'סוד קטן', date: '2020-01-01' });
  const event = { type: 'other', title: 'הפתעה', date: '2027-05-05' };
  const planned = await client.ok(f.cookie, 'POST', `/spaces/${f.spaceId}/events`, event);
  const idea = await client.ok(f.cookie, 'POST', `/spaces/${f.spaceId}/ideas`, { category: 'dates', text: 'קיאקים' });
  await client.ok(e.cookie, 'POST', `/spaces/${ours.id}/news/seen`);
  expect(await get()).toEqual([]);

  const phone = fakeBrowser();
  browsers.set(phone.subscription.endpoint, phone);
  await client.ok(e.cookie, 'POST', '/push/subscriptions', phone.subscription);
  const ask = { endpoint: phone.subscription.endpoint, partnerNews: true };
  await client.ok(e.cookie, 'PUT', '/push/subscriptions/partner-news', ask);
  const move = (kind, row, from, to) =>
    client.ok(f.cookie, 'POST', `/spaces/${from}/${kind}/${row.id}/move`, { spaceId: to });
  await move('memories', old, f.spaceId, ours.id);
  await expect.poll(() => sent.length).toBe(1);
  expect(JSON.parse(sent[0].text)).toMatchObject({ body: 'גל: חוויה חדשה, סוד קטן', url: `/memories/${old.id}` });
  await move('events', planned, f.spaceId, ours.id);
  await move('ideas', idea, f.spaceId, ours.id);
  expect((await get()).map((i) => i.title)).toEqual(['קיאקים', 'הפתעה', 'סוד קטן']);

  // A comment from either of their profiles; mine, and one in the trash's memory, aren't news
  await client.ok(e.cookie, 'POST', `/spaces/${ours.id}/news/seen`);
  newsService.forgetQuiet();
  sent = [];
  const comment = (user, spaceId, text) =>
    client.ok(user.cookie, 'POST', `/spaces/${spaceId}/comments`, { memoryId: old.id, text });
  await comment(e, ours.id, 'שלי');
  await comment(f, ours.id, 'איזה יום');
  await expect.poll(() => sent.length).toBe(1);
  expect(JSON.parse(sent[0].text)).toMatchObject({ body: 'גל: תגובה על סוד קטן', url: `/memories/${old.id}` });
  expect(sent[0].text).not.toContain('איזה יום');
  await comment(f, f.spaceId, 'מהפרופיל שלי');
  expect((await get()).map((i) => [i.kind, i.title, i.memoryId, i.memoryTitle])).toEqual([
    ['comment', 'מהפרופיל שלי', old.id, 'סוד קטן'],
    ['comment', 'איזה יום', old.id, 'סוד קטן'],
  ]);
  await client.ok(e.cookie, 'DELETE', `/spaces/${ours.id}/memories/${old.id}`);
  expect(await get()).toEqual([]);

  // Taken back, it's the writer's own again
  await move('ideas', idea, ours.id, f.spaceId);
  expect((await client.ok(f.cookie, 'GET', `/spaces/${ours.id}/ideas`)).map((i) => i.text)).toEqual([]);
});

test('the update can be undone and done again', async () => {
  const { migrator } = await import('../src/db/migrator.js');
  await migrator.down({ to: '0039-shared-at.js' });
  await migrator.up();
  expect((await news(a)).partnerName).toBe('יואב');
});

describe('the quiet time after a notice', () => {
  const event = (title) =>
    client.ok(b.cookie, 'POST', `/spaces/${couple.id}/events`, { type: 'other', title, date: '2027-05-01' });
  const told = (n) => newsService.tell({ id: couple.id, type: 'couple' }, { id: b.id, name: 'יואב' }, n);
  let works;
  beforeEach(() => {
    works = pushService.transport;
  });
  afterEach(() => {
    pushService.transport = works;
    vi.useRealTimers();
  });

  test('a notice that got nowhere leaves none behind it', async () => {
    pushService.transport = async () => ({ status: 500 });
    const [here] = await client.ok(b.cookie, 'GET', `/spaces/${couple.id}/events`);
    await told({ kind: 'event', ids: [here.id] });
    pushService.transport = works;
    await event('שני');
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0].text).toContain('שני');
  });

  const seconds = (n) => vi.advanceTimersByTimeAsync(n * 1000);
  const TEN_MINUTES = 10 * 60;
  /** Real rows of the journal, told by hand later: a request would wait for the clock, which is a fake one. */
  const rows = async (...titles) => {
    const made = [];
    for (const title of titles) made.push(await event(title));
    await new Promise((resolve) => setTimeout(resolve, 50)); // Their own notices
    newsService.forgetQuiet();
    sent = [];
    return made;
  };
  const toldOf = (...some) => told({ kind: 'event', ids: some.map((row) => row.id) });

  test('what came in it is told in one notice when it ends', async () => {
    const [first, second, third] = await rows('ראשון', 'שני', 'שלישי');
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
    await toldOf(first);
    await toldOf(second);
    await toldOf(third);
    expect(sent).toHaveLength(1);
    await seconds(TEN_MINUTES);
    vi.useRealTimers();
    await expect.poll(() => sent.length).toBe(2);
    expect(JSON.parse(sent[1].text)).toMatchObject({ body: 'יואב: 2 דברים חדשים ביומן', url: '/' });
  });

  test('without what was deleted or taken back meanwhile, and with its name as it is now', async () => {
    const [first, deleted, takenBack, renamed] = await rows('ראשון', 'טבעת', 'הפתעה', 'שם ישן');
    await toldOf(first);
    await toldOf(deleted, takenBack, renamed);
    const { Event } = await import('../src/models/index.js');
    await client.ok(b.cookie, 'DELETE', `/spaces/${couple.id}/events/${deleted.id}`);
    await client.ok(b.cookie, 'POST', `/spaces/${couple.id}/events/${takenBack.id}/move`, { spaceId: b.spaceId });
    await Event.update({ title: 'שם חדש' }, { where: { id: renamed.id } });
    await newsService.endQuiet(a.id);
    expect(sent).toHaveLength(2);
    expect(JSON.parse(sent[1].text)).toMatchObject({ body: 'יואב: אירוע חדש, שם חדש', url: '/events' });
  });

  test('and nothing at all when none of it is left', async () => {
    const [first, deleted] = await rows('ראשון', 'טבעת');
    await toldOf(first);
    await toldOf(deleted);
    await client.ok(b.cookie, 'DELETE', `/spaces/${couple.id}/events/${deleted.id}`);
    await newsService.endQuiet(a.id);
    expect(sent).toHaveLength(1);
  });

  test('and only what came after the partner looked', async () => {
    const [first, second, third] = await rows('ראשון', 'שני', 'שלישי');
    await toldOf(first);
    await toldOf(second);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await newsService.markSeen({ id: couple.id }, a.id);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await toldOf(third);
    await newsService.endQuiet(a.id);
    expect(sent).toHaveLength(2);
    expect(sent[1].text).toContain('אירוע חדש, שלישי');
  });

  test('and not when the partner has already seen all of it', async () => {
    const [first, second] = await rows('ראשון', 'שני');
    await toldOf(first);
    await toldOf(second);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await newsService.markSeen({ id: couple.id }, a.id);
    await newsService.endQuiet(a.id);
    expect(sent).toHaveLength(1);
  });
});

test('"I saw it" is only of what was on the screen: what came meanwhile is still news', async () => {
  const g = await client.register('news-g', { name: 'רונה' });
  const h = await client.register('news-h', { name: 'דן' });
  const ours = await client.pair(g, h);
  const get = () => client.ok(g.cookie, 'GET', `/spaces/${ours.id}/news`);
  await client.createMemory(h, ours.id, { title: 'הוצג' });
  const shown = await get();
  await client.createMemory(h, ours.id, { title: 'נוסף אחר כך' });
  await client.ok(g.cookie, 'POST', `/spaces/${ours.id}/news/seen`, { until: shown.items[0].at });
  expect((await get()).items.map((i) => i.title)).toEqual(['נוסף אחר כך']);
  const odd = await client.api(g.cookie, 'POST', `/spaces/${ours.id}/news/seen`, { until: 'מחר' });
  expect(odd.status).toBe(400);
});
