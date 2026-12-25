import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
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
