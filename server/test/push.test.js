import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { fromHebrew, toHebrew } from '../../client/src/utils/hebrewDate.js';
import { startApp } from './helpers/app.js';
import { createClient, PASSWORD } from './helpers/client.js';
import { fakeBrowser } from './helpers/pushBrowser.js';

// Reminders on the phone: off until someone turns them on, sent encrypted to that browser alone, each once, in the
// daytime, and only while that browser is still signed in. No test talks to a real push service.
let app, client, pushService, reminderService, models;
/** What would have gone to the push services: { endpoint, headers, text } (text as the browser reads it). */
let sent;
/** How each push service answers, by endpoint; 201 unless set. */
let answers;
const browsers = new Map();

beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  models = app.models;
  ({ pushService } = await import('../src/services/push.service.js'));
  ({ reminderService } = await import('../src/services/reminder.service.js'));
  pushService.transport = async (endpoint, init) => {
    const browser = browsers.get(endpoint);
    sent.push({ endpoint, headers: init.headers, redirect: init.redirect, text: browser?.read(init.body) });
    return { status: answers.get(endpoint) ?? 201 };
  };
});
afterAll(() => app.close());
beforeEach(async () => {
  sent = [];
  answers = new Map();
  // Each test with its own browsers only: the people of earlier tests stay, without reminders.
  await models.SentReminder.destroy({ where: {} });
  await models.PushSubscription.destroy({ where: {} });
});

/** 10:00 in Israel, and 23:30. */
const MORNING = new Date('2027-03-10T08:00:00Z');
const NIGHT = new Date('2027-03-10T21:30:00Z');

async function turnOn(user, cookie = user.cookie) {
  const browser = fakeBrowser();
  browsers.set(browser.subscription.endpoint, browser);
  const result = await client.api(cookie, 'POST', '/push/subscriptions', browser.subscription);
  expect(result.status).toBe(204);
  return browser;
}
const addEvent = (user, spaceId, fields) =>
  client.ok(user.cookie, 'POST', `/spaces/${spaceId}/events`, { type: 'other', ...fields });
const texts = (browser) => sent.filter((s) => s.endpoint === browser.subscription.endpoint).map((s) => s.text);

test('the key is the same every time, and only for someone signed in', async () => {
  const user = await client.register('push-key');
  const first = await client.ok(user.cookie, 'GET', '/push/key');
  expect(Buffer.from(first.publicKey, 'base64url')).toHaveLength(65);
  expect(await client.ok(user.cookie, 'GET', '/push/key')).toEqual(first);
  expect((await client.api(null, 'GET', '/push/key')).status).toBe(401);
});

test('only the push services of real browsers are accepted, with real keys', async () => {
  const user = await client.register('push-hosts');
  const { keys } = fakeBrowser().subscription;
  for (const endpoint of [
    'http://fcm.googleapis.com/fcm/send/x',
    'https://192.168.1.1/x',
    'https://example.com/x',
    'https://fcm.googleapis.com:8443/x',
    'https://fcm.googleapis.com.example.com/x',
    'https://user@fcm.googleapis.com/x',
  ]) {
    expect((await client.api(user.cookie, 'POST', '/push/subscriptions', { endpoint, keys })).status).toBe(400);
  }
  const endpoint = 'https://web.push.apple.com/abc';
  for (const bad of [
    { ...keys, p256dh: 'abc' },
    { ...keys, auth: keys.p256dh },
  ])
    expect((await client.api(user.cookie, 'POST', '/push/subscriptions', { endpoint, keys: bad })).status).toBe(400);
  expect((await client.api(user.cookie, 'POST', '/push/subscriptions', { endpoint, keys })).status).toBe(204);
  expect((await client.api(null, 'POST', '/push/subscriptions', { endpoint, keys })).status).toBe(401);
});

test('a week before, the day before and on the day, once each, in the daytime; the name only, no notes', async () => {
  const user = await client.register('push-days');
  const phone = await turnOn(user);
  await addEvent(user, user.spaceId, { title: 'ארוחה אצל סבתא', date: '2027-03-11', notes: 'להביא עוגה' });
  await addEvent(user, user.spaceId, { title: 'טיול', date: '2027-03-17' });
  await addEvent(user, user.spaceId, { title: 'הצגה', date: '2027-03-10' });
  await addEvent(user, user.spaceId, { title: 'עוד שלושה ימים', date: '2027-03-13' });

  expect(await reminderService.sendDue(NIGHT)).toBe(0);
  expect(sent).toEqual([]);

  expect(await reminderService.sendDue(MORNING)).toBe(3);
  const messages = texts(phone).map((text) => JSON.parse(text));
  expect(messages.map((m) => m.body).sort()).toEqual(['בעוד שבוע: טיול', 'היום: הצגה', 'מחר: ארוחה אצל סבתא'].sort());
  expect(JSON.stringify(messages)).not.toContain('עוגה');
  expect(messages[0]).toMatchObject({ title: 'יומן זוגי', url: '/events' });
  expect(sent[0].redirect).toBe('error');
  expect(sent[0].headers).toMatchObject({ 'Content-Encoding': 'aes128gcm', TTL: '86400' });
  expect(sent[0].headers.Authorization).toMatch(/^vapid t=.+, k=/);

  // The next hour: nothing again.
  expect(await reminderService.sendDue(new Date(MORNING.getTime() + 60 * 60 * 1000))).toBe(0);
  expect(sent).toHaveLength(3);
});

test('the hour is in the reminder, and so are the days of a holiday; one that is over today is quiet', async () => {
  const user = await client.register('push-hours');
  const phone = await turnOn(user);
  const add = (title, date, more) => addEvent(user, user.spaceId, { title, date, ...more });
  await add('קניות', '2027-03-11', { time: '18:30' });
  await add('הצגה', '2027-03-10', { time: '20:00' });
  await add('ריצה', '2027-03-10', { time: '07:00' });
  await add('אילת', '2027-03-17', { endDate: '2027-03-20' });
  await add('כבר באמצע', '2027-03-09', { endDate: '2027-03-12' });
  expect(await reminderService.sendDue(MORNING)).toBe(3);
  const bodies = texts(phone).map((text) => JSON.parse(text).body);
  expect(bodies.sort()).toEqual(['היום ב־20:00: הצגה', 'מחר ב־18:30: קניות', 'בעוד שבוע: אילת, 17–20 במרץ'].sort());
});

test('a weekly event early in the morning is told of the day before, and one whose hour moved is told of again', async () => {
  const user = await client.register('push-early');
  const phone = await turnOn(user);
  const bodies = () => texts(phone).map((text) => JSON.parse(text).body);
  const add = (title, date, more) => addEvent(user, user.spaceId, { title, date, ...more });
  await add('פילאטיס', '2027-03-04', { repeat: 'weekly', time: '08:00' });
  await add('חוג', '2027-03-03', { repeat: 'weekly', time: '19:00' });
  const shopping = await add('קניות', '2027-03-10', { time: '18:00' });
  expect(await reminderService.sendDue(MORNING)).toBe(3);
  expect(bodies().sort()).toEqual(['היום ב־18:00: קניות', 'היום ב־19:00: חוג', 'מחר ב־08:00: פילאטיס']);

  await client.edit(user, `/spaces/${user.spaceId}/events/${shopping.id}`, { time: '12:30' });
  const hourLater = new Date(MORNING.getTime() + 60 * 60 * 1000);
  expect(await reminderService.sendDue(hourLater)).toBe(1);
  expect(bodies().at(-1)).toBe('היום ב־12:30: קניות');
  const tags = texts(phone)
    .map((text) => JSON.parse(text))
    .filter(({ body }) => body.includes('קניות'));
  expect(new Set(tags.map(({ tag }) => tag)).size).toBe(1); // In place of the earlier one
  expect(await reminderService.sendDue(hourLater)).toBe(0);
});

test('a weekly event is told of on its day only, a monthly one the day before and on the day', async () => {
  const user = await client.register('push-repeats');
  const phone = await turnOn(user);
  // MORNING is Wednesday 10 March 2027
  await addEvent(user, user.spaceId, { title: 'פילאטיס', date: '2027-01-06', repeat: 'weekly' }); // Wednesdays
  await addEvent(user, user.spaceId, { title: 'חוג', date: '2027-01-11', repeat: 'weekly' }); // Mondays: not 7 days ahead
  await addEvent(user, user.spaceId, { title: 'שכר דירה', date: '2026-12-11', repeat: 'monthly' }); // tomorrow
  await addEvent(user, user.spaceId, {
    title: 'נגמר',
    date: '2027-01-06',
    repeat: 'weekly',
    repeatUntil: '2027-02-24',
  });

  expect(await reminderService.sendDue(MORNING)).toBe(2);
  const bodies = texts(phone).map((text) => JSON.parse(text).body);
  expect(bodies.sort()).toEqual(['היום: פילאטיס', 'מחר: שכר דירה'].sort());
});

test('a yearly event comes back by its own calendar, the Hebrew one too; a deleted one is quiet', async () => {
  const user = await client.register('push-yearly');
  const phone = await turnOn(user);
  await addEvent(user, user.spaceId, { title: 'יום הנישואין', date: '2019-03-11', yearly: true });
  const tomorrow = toHebrew(new Date(2027, 2, 11));
  const lastYear = fromHebrew({ ...tomorrow, year: tomorrow.year - 3 });
  const iso = `${lastYear.getFullYear()}-${String(lastYear.getMonth() + 1).padStart(2, '0')}-${String(lastYear.getDate()).padStart(2, '0')}`;
  await addEvent(user, user.spaceId, { title: 'יום הולדת עברי', date: iso, yearly: true, calendar: 'hebrew' });
  const gone = await addEvent(user, user.spaceId, { title: 'נמחק', date: '2027-03-11' });
  await client.ok(user.cookie, 'DELETE', `/spaces/${user.spaceId}/events/${gone.id}`);

  await reminderService.sendDue(MORNING);
  expect(
    texts(phone)
      .map((t) => JSON.parse(t).body)
      .sort(),
  ).toEqual(['מחר: יום הולדת עברי', 'מחר: יום הנישואין']);
});

test("a couple's event reaches both who turned it on; one's own stays one's own; each phone gets its own copy", async () => {
  const a = await client.register('push-a');
  const b = await client.register('push-b');
  const c = await client.register('push-c');
  const couple = await client.pair(a, b);
  const [aPhone, aComputer, bPhone] = [await turnOn(a), await turnOn(a), await turnOn(b)];
  await addEvent(a, couple.id, { title: 'יום השנה שלנו', date: '2027-03-11' });
  await addEvent(a, a.spaceId, { title: 'הפתעה בשבילה', date: '2027-03-11' });
  await addEvent(c, c.spaceId, { title: 'של מישהו אחר', date: '2027-03-11' });

  await reminderService.sendDue(MORNING);
  for (const browser of [aPhone, aComputer])
    expect(
      texts(browser)
        .map((t) => JSON.parse(t).body)
        .sort(),
    ).toEqual(['מחר: הפתעה בשבילה', 'מחר: יום השנה שלנו']);
  expect(texts(bPhone).map((t) => JSON.parse(t).body)).toEqual(['מחר: יום השנה שלנו']);
  expect(sent.some((s) => s.text?.includes('של מישהו אחר'))).toBe(false);
});

test('signed out, or a browser its push service says is gone: no more reminders there', async () => {
  const user = await client.register('push-out');
  const signIn = async () =>
    (await client.api(null, 'POST', '/auth/login', { email: user.email, password: PASSWORD })).cookie;
  const [laptopCookie, oldCookie] = [await signIn(), await signIn()];
  const phone = await turnOn(user);
  const laptop = await turnOn(user, laptopCookie);
  const old = await turnOn(user, oldCookie);
  await addEvent(user, user.spaceId, { title: 'פגישה', date: '2027-03-11' });

  await client.ok(laptopCookie, 'POST', '/auth/logout');
  answers.set(old.subscription.endpoint, 410);
  await reminderService.sendDue(MORNING);
  expect(texts(phone)).toHaveLength(1);
  expect(texts(laptop)).toEqual([]);
  expect(await models.PushSubscription.count({ where: { userId: user.id } })).toBe(1);

  // "Sign out everywhere" ends it on the phone too.
  await client.ok(user.cookie, 'POST', '/auth/logout-everywhere');
  await models.SentReminder.destroy({ where: {} });
  sent = [];
  await reminderService.sendDue(MORNING);
  expect(sent).toEqual([]);
  expect(await models.PushSubscription.count({ where: { userId: user.id } })).toBe(0);
});

test("a push service that couldn't be reached: tried again the next hour", async () => {
  const user = await client.register('push-retry');
  const phone = await turnOn(user);
  await addEvent(user, user.spaceId, { title: 'רופא', date: '2027-03-11' });
  answers.set(phone.subscription.endpoint, 503);
  expect(await reminderService.sendDue(MORNING)).toBe(0);
  answers.delete(phone.subscription.endpoint);
  expect(await reminderService.sendDue(new Date(MORNING.getTime() + 60 * 60 * 1000))).toBe(1);
  expect(texts(phone)).toHaveLength(2);
});

test("turning off is for one's own browser only; the test message reaches each of them", async () => {
  const a = await client.register('push-off-a');
  const b = await client.register('push-off-b');
  const [aPhone, aComputer] = [await turnOn(a), await turnOn(a)];
  const bPhone = await turnOn(b);
  const stranger = { endpoint: bPhone.subscription.endpoint };
  expect((await client.api(a.cookie, 'DELETE', '/push/subscriptions', stranger)).status).toBe(204);
  expect(await models.PushSubscription.count({ where: { userId: b.id } })).toBe(1);
  await client.ok(a.cookie, 'DELETE', '/push/subscriptions', { endpoint: aComputer.subscription.endpoint });

  expect(await client.ok(a.cookie, 'POST', '/push/test')).toEqual({ delivered: 1, failed: 0, devices: 1 });
  expect(texts(aPhone)).toHaveLength(1);
  expect(texts(bPhone)).toEqual([]);
});

test('the same browser signed in as someone else is theirs now', async () => {
  const a = await client.register('push-shared-a');
  const b = await client.register('push-shared-b');
  const browser = fakeBrowser();
  browsers.set(browser.subscription.endpoint, browser);
  await client.ok(a.cookie, 'POST', '/push/subscriptions', browser.subscription);
  await client.ok(b.cookie, 'POST', '/push/subscriptions', browser.subscription);
  expect(await models.PushSubscription.count({ where: { userId: a.id } })).toBe(0);
  expect(await models.PushSubscription.count({ where: { userId: b.id } })).toBe(1);
});

test('a journal nobody opened for a month still reminds; signing out, here or from another device, stops it', async () => {
  const user = await client.register('push-month');
  const browser = await turnOn(user);
  await addEvent(user, user.spaceId, { title: 'יום הולדת', date: '2027-03-11' });
  const expired = (days) => ({ sessionExpiresAt: new Date(Date.now() - days * 86_400_000) });
  await models.PushSubscription.update(expired(5), { where: { userId: user.id } });
  expect(await reminderService.sendDue(MORNING)).toBe(1);
  expect(JSON.parse(texts(browser)[0]).body).toBe('מחר: יום הולדת');
  await pushService.removeOld();
  expect(await models.PushSubscription.count()).toBe(1);

  const other = (await client.api(null, 'POST', '/auth/login', { email: user.email, password: PASSWORD })).cookie;
  const devices = await client.ok(other, 'GET', '/auth/sessions');
  await client.ok(other, 'DELETE', `/auth/sessions/${devices.find((d) => !d.current).id}`);
  expect(await models.PushSubscription.count()).toBe(0);

  await turnOn(user, other);
  await models.PushSubscription.update(expired(336), { where: { userId: user.id } });
  await pushService.removeOld();
  expect(await models.PushSubscription.count()).toBe(0);
});

test('a couple journal that ended reminds neither of the two', async () => {
  const a = await client.register('push-end-a', { name: 'א' });
  const b = await client.register('push-end-b', { name: 'ב' });
  const couple = await client.pair(a, b);
  await addEvent(a, couple.id, { title: 'יום השנה שלנו', date: '2027-03-11' });
  await addEvent(b, b.spaceId, { title: 'שלי', date: '2027-03-11' });
  await turnOn(a);
  const own = await turnOn(b);
  await client.ok(a.cookie, 'DELETE', '/couple');
  expect(await reminderService.sendDue(MORNING)).toBe(1);
  expect(texts(own).map((text) => JSON.parse(text).body)).toEqual(['מחר: שלי']);
});
