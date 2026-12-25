import { buffer } from 'node:stream/consumers';
import yauzl from 'yauzl';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';
import { fakeBrowser } from './helpers/pushBrowser.js';

// One server, many people at once: several couples and people on their own, all writing at the same moment. Each
// sees their own and never a word, a photo or a reminder of anyone else's, in any list, file, copy or notice.
const COUPLES = 5;
const SINGLES = 4;

let app, client, reminderService, pushService;
const people = []; // { user, spaces: [ids], marks: [words only they may see], browser }
const photosOf = new Map(); // spaceId → [photoId]

beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  ({ reminderService } = await import('../src/services/reminder.service.js'));
  ({ pushService } = await import('../src/services/push.service.js'));

  // Everyone signs up and pairs at the same time.
  const couples = await Promise.all(
    Array.from({ length: COUPLES }, async (_, i) => {
      const [a, b] = await Promise.all([client.register(`many-a${i}`), client.register(`many-b${i}`)]);
      return { a, b, space: await client.pair(a, b) };
    }),
  );
  const singles = await Promise.all(Array.from({ length: SINGLES }, (_, i) => client.register(`many-s${i}`)));

  const write = async (user, spaceId, mark) => {
    await Promise.all([
      client.createMemoryWithPhoto(user, spaceId, { title: `זיכרון ${mark}` }).then((m) => {
        photosOf.set(spaceId, [...(photosOf.get(spaceId) ?? []), ...m.photos.map((p) => p.id)]);
      }),
      client.ok(user.cookie, 'POST', `/spaces/${spaceId}/events`, {
        type: 'other',
        title: `אירוע ${mark}`,
        date: '2027-03-11',
      }),
      client.ok(user.cookie, 'POST', `/spaces/${spaceId}/ideas`, { category: 'dates', text: `רעיון ${mark}` }),
    ]);
    const gone = await client.createMemory(user, spaceId, { title: `נמחק ${mark}` });
    await client.ok(user.cookie, 'DELETE', `/spaces/${spaceId}/memories/${gone.id}`);
  };

  const jobs = [];
  couples.forEach(({ a, b, space }, i) => {
    const shared = `זוג${i}`;
    const [ma, mb] = [`אישי-a${i}`, `אישי-b${i}`];
    people.push({ user: a, spaces: [a.spaceId, space.id], marks: [ma, shared] });
    people.push({ user: b, spaces: [b.spaceId, space.id], marks: [mb, shared] });
    jobs.push(write(a, a.spaceId, ma), write(b, b.spaceId, mb), write(a, space.id, shared));
  });
  singles.forEach((user, i) => {
    const mark = `לבד${i}`;
    people.push({ user, spaces: [user.spaceId], marks: [mark] });
    jobs.push(write(user, user.spaceId, mark));
  });
  await Promise.all(jobs);

  for (const person of people) {
    person.browser = fakeBrowser();
    await client.ok(person.user.cookie, 'POST', '/push/subscriptions', person.browser.subscription);
  }
}, 120_000);
afterAll(() => app.close());

const allMarks = () => [...new Set(people.flatMap((p) => p.marks))];
/** Every mark in `text` that isn't this person's. */
const foreign = (person, text) => allMarks().filter((mark) => !person.marks.includes(mark) && text.includes(mark));

test('every list of every journal holds its own content only, and each person sees only their own journals', async () => {
  await Promise.all(
    people.map(async (person) => {
      const spaces = await client.ok(person.user.cookie, 'GET', '/spaces');
      expect(spaces.map((s) => s.id).sort()).toEqual([...person.spaces].sort());
      for (const spaceId of person.spaces) {
        for (const list of ['memories', 'events', 'ideas', 'trash']) {
          const body = await client.ok(person.user.cookie, 'GET', `/spaces/${spaceId}/${list}`);
          expect(foreign(person, JSON.stringify(body))).toEqual([]);
        }
      }
      for (const list of ['viewed', 'saved'])
        expect(
          foreign(person, JSON.stringify(await client.ok(person.user.cookie, 'GET', `/users/me/activity/${list}`))),
        ).toEqual([]);
    }),
  );
});

test('no one reaches another journal or its photos, by any address', async () => {
  const everySpace = [...new Set(people.flatMap((p) => p.spaces))];
  await Promise.all(
    people.map(async (person) => {
      for (const spaceId of everySpace.filter((id) => !person.spaces.includes(id))) {
        for (const list of ['memories', 'events', 'ideas', 'trash', 'notifications'])
          expect((await client.api(person.user.cookie, 'GET', `/spaces/${spaceId}/${list}`)).status).toBe(404);
        for (const photoId of photosOf.get(spaceId) ?? []) {
          for (const via of [spaceId, person.spaces[0]])
            expect((await client.api(person.user.cookie, 'GET', `/spaces/${via}/photos/${photoId}/file`)).status).toBe(
              404,
            );
          expect((await client.api(person.user.cookie, 'GET', `/social/photos/${photoId}/file`)).status).toBe(404);
        }
      }
    }),
  );
}, 120_000); // Close to two thousand requests

test("each one's copy (export) holds their own journals only", async () => {
  for (const person of people) {
    const { data } = await client.api(person.user.cookie, 'GET', '/users/me/export');
    const zip = await yauzl.fromBufferPromise(data, { lazyEntries: true });
    for await (const entry of zip.eachEntry()) {
      if (entry.fileName !== 'data.json') continue;
      const text = String(await buffer(await zip.openReadStreamPromise(entry)));
      expect(foreign(person, text)).toEqual([]);
      for (const mark of person.marks) expect(text).toContain(mark);
    }
  }
});

test("each phone gets its own journals' reminders only", async () => {
  const sent = [];
  pushService.transport = async (endpoint, init) => {
    const person = people.find((p) => p.browser.subscription.endpoint === endpoint);
    sent.push({ person, text: person.browser.read(init.body) });
    return { status: 201 };
  };
  await reminderService.sendDue(new Date('2027-03-10T08:00:00Z'));
  for (const person of people) {
    const texts = sent.filter((s) => s.person === person).map((s) => s.text);
    expect(texts).toHaveLength(person.marks.length); // tomorrow's event of each of their journals
    expect(foreign(person, texts.join(' '))).toEqual([]);
  }
});

test('where the backups are stays with whoever runs the computer', async () => {
  const phone = createClient(app.baseUrl, { headers: { 'X-Forwarded-For': '100.64.0.9' } });
  for (const person of people.slice(0, 3)) {
    const status = await phone.ok(person.user.cookie, 'GET', '/backups/status');
    expect(status).not.toHaveProperty('dir');
    expect(JSON.stringify(status)).not.toContain(app.dir);
  }
});
