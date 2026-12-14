import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, fixture } from './helpers/client.js';

// Reporting something in the community, and hiding it from the computer the journal runs on. Hidden, it must not be
// found anywhere by anyone but the members of its space. A couple shares everything; a friend follows them, comments
// and is tagged; a guest looks around; and a signed-out visitor follows links.
let app, dist, client, a, b, friend, guest, couple, dana, friendly, memory, plain, comment, reply, story;

const ok = (user, method, path, body) => client.ok(user?.cookie, method, path, body);
const status = async (user, path) => (await client.api(user?.cookie, 'GET', path)).status;
const own = (user, path) => `/spaces/${user.spaceId}${path}`;
const inCouple = (path) => `/spaces/${couple.id}${path}`;
/** A public read, signed in as one's personal profile. */
const as = (user, path) => `/social${path}${user ? `?as=${user.spaceId}` : ''}`;
const ids = (items) => items.map((item) => item.id);
const report = (user, targetType, targetId, more) =>
  client.api(user.cookie, 'POST', own(user, '/reports'), { targetType, targetId, reason: 'spam', ...more });

/** Runs the owner's tool with these lines typed into it. */
const decide = (...lines) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, ['scripts/reports.js'], {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => resolve({ code, output }));
    child.stdin.end(lines.map((line) => `${line}\n`).join(''));
  });

async function hide(targetType, targetId) {
  expect((await report(guest, targetType, targetId)).status).toBe(204);
  const { code, output } = await decide('h');
  expect(output).toContain('Hidden.');
  expect(code).toBe(0);
}
async function showAgain() {
  const { output } = await decide('1');
  expect(output).toContain('Shown again.');
}

/** The whole page a link gives, the way a messaging app asks for it. */
const page = async (path) => (await fetch(`${new URL(app.baseUrl).origin}${path}`)).text();

/** Every place the community shows things, as [what, whether it's there], for someone who isn't a member. */
async function everywhere() {
  const { data: profile, status: profileStatus } = await client.api(guest.cookie, 'GET', as(guest, '/profiles/dana'));
  const { data: post } = await client.api(null, 'GET', `/social/memories/${memory.id}`);
  const threads = (await client.api(null, 'GET', `/social/memories/${memory.id}/comments`)).data;
  const thread = Array.isArray(threads) && threads.find((t) => t.id === comment.id);
  const directory = (await ok(guest, 'GET', as(guest, '/profiles'))).items;
  const listed = async (user, path) => ids((await ok(user, 'GET', path)).items);
  const explore = await listed(guest, own(guest, '/feed?tab=explore'));
  const following = await listed(friend, own(friend, '/feed?tab=following'));
  const bar = (await ok(friend, 'GET', own(friend, '/stories'))).flatMap((g) => ids(g.stories));
  const rings = await client.api(null, 'GET', '/social/profiles/dana/stories');
  const friendsNews = (await ok(friend, 'GET', own(friend, '/notifications'))).items;
  const couplesNews = (await ok(a, 'GET', inCouple('/notifications'))).items;
  const friendProfile = await ok(guest, 'GET', as(guest, '/profiles/friendly'));
  const friendPrivacy = await ok(friend, 'GET', own(friend, '/privacy'));
  const saved = await listed(friend, '/users/me/activity/saved');
  const tags = await listed(null, '/social/profiles/friendly/tagged');
  return {
    profile: {
      'its page': profileStatus === 200,
      'the directory': directory.some((p) => p.id === dana.id),
      'its picture': (await status(null, `/social/photos/${dana.avatarPhotoId}/file`)) === 200,
      'its link preview': (await page('/u/dana')).includes('דנה ויואב'),
      'the number of profiles followed': friendProfile.stats.following === 1 && friendPrivacy.following === 1,
    },
    memory: {
      'its page': (await status(null, `/social/memories/${memory.id}`)) === 200,
      'its photo': (await status(null, `/social/photos/${memory.photos[0].id}/file`)) === 200,
      'its comments': (await status(null, `/social/memories/${memory.id}/comments`)) === 200,
      'its link preview': (await page(`/m/${memory.id}`)).includes('הים בלילה'),
      explore: explore.includes(memory.id),
      following: following.includes(memory.id),
      'where the friend is tagged': tags.includes(memory.id),
      "the friend's notifications": friendsNews.some((n) => n.memory?.id === memory.id),
      'what the friend saved': saved.includes(memory.id),
      'a story that shares it': bar.includes(story.about),
    },
    comment: {
      'in the thread': Boolean(thread) && ids(thread.replies).includes(reply.id),
      'in the count': post.commentCount === 3,
      'in the couple’s notifications': couplesNews.some((n) => n.type === 'comment' && n.text === 'תגובה ראשונה'),
      'the replies to it': couplesNews.some((n) => n.text === 'תשובה'),
    },
    story: {
      'the bar': bar.includes(story.id),
      'the profile': rings.status === 200 && ids(rings.data).includes(story.id),
      'the ring': profileStatus === 200 && profile.stories.count === 2,
      'its photo': (await status(null, `/social/photos/${story.photoId}/file`)) === 200,
    },
    plain: {
      explore: explore.includes(plain.id),
      'its page': (await status(null, `/social/memories/${plain.id}`)) === 200,
    },
  };
}
const all = (places, value) => Object.fromEntries(Object.keys(places).map((place) => [place, value]));

beforeAll(async () => {
  dist = await fs.mkdtemp(path.join(os.tmpdir(), 'zugi-dist-'));
  await fs.writeFile(path.join(dist, 'index.html'), '<html><head><title>יומן זוגי</title></head><body></body></html>');
  app = await startApp({ env: { CLIENT_DIST: dist } });
  client = createClient(app.baseUrl);
  a = await client.register('partner-a', { name: 'דנה' });
  b = await client.register('partner-b', { name: 'יואב' });
  friend = await client.register('friend');
  guest = await client.register('guest');
  couple = await client.pair(a, b);

  await ok(a, 'PATCH', inCouple('/profile'), { handle: 'dana', displayName: 'דנה ויואב', visibility: 'public' });
  const picture = await fixture('with-gps.jpg');
  dana = await ok(a, 'PUT', inCouple('/profile/avatar'), client.photoForm(picture));
  friendly = await ok(friend, 'PATCH', own(friend, '/profile'), { handle: 'friendly', visibility: 'public' });
  await ok(friend, 'POST', own(friend, `/follows/${dana.id}`));

  memory = await client.createMemoryWithPhoto(a, couple.id, { title: 'הים בלילה' });
  plain = await client.createMemory(a, couple.id, { title: 'עוד אחת' });
  for (const { id } of [memory, plain])
    await ok(a, 'PATCH', inCouple(`/memories/${id}/visibility`), { visibility: 'public' });
  await ok(a, 'PUT', inCouple(`/memories/${memory.id}/tags`), { profileIds: [friendly.id] });
  const [tag] = await ok(friend, 'GET', own(friend, '/tags/requests'));
  await ok(friend, 'POST', own(friend, `/tags/${tag.id}/approve`));

  await ok(friend, 'PUT', `/users/me/activity/saved/${memory.id}`);
  comment = await ok(friend, 'POST', own(friend, '/comments'), { memoryId: memory.id, text: 'תגובה ראשונה' });
  reply = await ok(guest, 'POST', own(guest, '/comments'), {
    memoryId: memory.id,
    text: 'תשובה',
    parentId: comment.id,
  });
  await ok(a, 'POST', inCouple('/comments'), { memoryId: memory.id, text: 'תודה לכולם' });
  const shared = await ok(a, 'POST', inCouple('/stories'), {
    kind: 'memory',
    refMemoryId: memory.id,
    visibility: 'public',
  });
  const form = client.photoForm(picture, { kind: 'photo', visibility: 'public' });
  story = { ...(await ok(b, 'POST', inCouple('/stories'), form)), about: shared.id };
});
afterAll(async () => {
  await app.close();
  await fs.rm(dist, { recursive: true, force: true });
});

test('everything is there to begin with', async () => {
  for (const [kind, places] of Object.entries(await everywhere())) expect(places, kind).toEqual(all(places, true));
});

describe('reporting', () => {
  const openReports = () => app.models.Report.findAll({ where: { status: 'open' }, raw: true });

  test('each of the four kinds, once for each profile; again only updates it', async () => {
    const targets = [
      ['memory', memory.id],
      ['comment', comment.id],
      ['story', story.id],
      ['profile', dana.id],
    ];
    for (const [type, id] of targets) expect((await report(guest, type, id)).status, type).toBe(204);
    expect((await report(guest, 'memory', memory.id, { reason: 'private_info', note: ' הכתובת שלי ' })).status).toBe(
      204,
    );
    const open = await openReports();
    expect(open).toHaveLength(4);
    expect(open.find((r) => r.targetType === 'memory')).toMatchObject({ reason: 'private_info', note: 'הכתובת שלי' });
    expect((await report(friend, 'memory', memory.id)).status).toBe(204);
    expect(await openReports()).toHaveLength(5);
  });

  test('only by someone signed in, about something they can see that is not their own', async () => {
    const hiddenFromGuest = await client.createMemory(a, couple.id, { title: 'פרטי' });
    const body = { targetType: 'memory', targetId: memory.id, reason: 'spam' };
    expect((await client.api(null, 'POST', own(guest, '/reports'), body)).status).toBe(401);
    expect((await client.api(friend.cookie, 'POST', own(guest, '/reports'), body)).status).toBe(404);
    expect((await report(guest, 'memory', hiddenFromGuest.id)).status).toBe(404);
    expect((await report(guest, 'story', memory.id)).status).toBe(404);
    for (const [user, type, id] of [
      [a, 'memory', memory.id],
      [b, 'story', story.id],
      [a, 'profile', dana.id],
      [friend, 'comment', comment.id],
    ])
      expect((await report(user, type, id)).status, type).toBe(400);
    for (const wrong of [{ reason: 'boring' }, { targetType: 'event' }, { targetId: 'x' }, { note: 'א'.repeat(501) }])
      expect((await report(guest, 'memory', memory.id, wrong)).status, JSON.stringify(wrong)).toBe(400);
    expect(await openReports()).toHaveLength(5);
  });

  test('the tool shows each thing once with what was said, and leaving it changes nothing', async () => {
    const { code, output } = await decide('l', 'x', '', 'l', 'l');
    expect(code).toBe(0);
    expect(output).toContain('4 things are waiting');
    expect(output).toContain('Memory by @dana, reported 2 times');
    expect(output).toContain('private_info: הכתובת שלי');
    expect(output).toContain('הים בלילה');
    expect(output).toContain(`/m/${memory.id}`);
    expect(output).toContain(`${memory.photos[0].id}.jpg`);
    expect(output).not.toContain('guest@example.com');
    // "x" isn't an answer, so it asked again, and then Enter kept it for later.
    expect(await openReports()).toHaveLength(1);
    expect((await decide('l')).output).toContain('1 thing is waiting');
    expect((await decide()).output).toContain('No reports are waiting');
    const places = await everywhere();
    for (const kind of Object.keys(places)) expect(places[kind], kind).toEqual(all(places[kind], true));
  });
});

describe('hidden, it is nowhere, and its members still see it with a note', () => {
  test('a memory', async () => {
    await hide('memory', memory.id);
    const places = await everywhere();
    expect(places.memory).toEqual(all(places.memory, false));
    expect(places.plain).toEqual(all(places.plain, true));
    expect(places.profile).toEqual(all(places.profile, true));
    expect((await ok(guest, 'GET', as(guest, '/profiles/dana'))).stats.memories).toBe(1);
    expect((await report(guest, 'memory', memory.id)).status).toBe(404);
    expect((await client.api(guest.cookie, 'POST', own(guest, `/likes/${memory.id}`))).status).toBe(404);

    const mine = await ok(b, 'GET', `/social/memories/${memory.id}?as=${couple.id}`);
    expect(mine).toMatchObject({ hidden: true, isMine: true });
    expect(ids(await ok(b, 'GET', inCouple('/memories')))).toContain(memory.id);
    // Sharing it again doesn't bring it back.
    for (const visibility of ['link', 'public'])
      await ok(a, 'PATCH', inCouple(`/memories/${memory.id}/visibility`), { visibility });
    expect(await status(null, `/social/memories/${memory.id}`)).toBe(404);

    await showAgain();
    const back = await everywhere();
    expect(back.memory).toEqual(all(back.memory, true));
  });

  test('a comment, with its replies', async () => {
    await hide('comment', comment.id);
    const places = await everywhere();
    expect(places.comment).toEqual(all(places.comment, false));
    expect((await ok(null, 'GET', `/social/memories/${memory.id}`)).commentCount).toBe(1);
    expect(places.memory).toEqual(all(places.memory, true));
    const threads = await ok(friend, 'GET', as(friend, `/memories/${memory.id}/comments`));
    expect(threads.find((t) => t.id === comment.id)).toMatchObject({ hidden: true, isMine: true });
    const answer = { memoryId: memory.id, text: 'עוד', parentId: comment.id };
    expect((await client.api(guest.cookie, 'POST', own(guest, '/comments'), answer)).status).toBe(404);
    await showAgain();
    const back = await everywhere();
    expect(back.comment).toEqual(all(back.comment, true));
  });

  test('a story', async () => {
    await hide('story', story.id);
    const places = await everywhere();
    expect(places.story).toEqual(all(places.story, false));
    const [mine] = await ok(a, 'GET', inCouple('/stories'));
    expect(mine.stories.find((s) => s.id === story.id)).toMatchObject({ hidden: true, isMine: true });
    await showAgain();
    const back = await everywhere();
    expect(back.story).toEqual(all(back.story, true));
  });

  test('a profile, with everything it has', async () => {
    // The friend recommends them, in a story.
    const { id } = await ok(friend, 'POST', own(friend, '/stories'), {
      kind: 'profile',
      refProfileId: dana.id,
      visibility: 'public',
    });
    const recommended = async () => ids(await ok(null, 'GET', '/social/profiles/friendly/stories')).includes(id);
    const thanks = async () =>
      (await ok(friend, 'GET', own(friend, '/notifications'))).items.some((n) => n.actor.id === dana.id);
    expect([await recommended(), await thanks()]).toEqual([true, true]);

    await hide('profile', dana.id);
    const places = await everywhere();
    for (const kind of ['profile', 'memory', 'story', 'plain'])
      expect(places[kind], kind).toEqual(all(places[kind], false));
    expect([await recommended(), await thanks()]).toEqual([false, false]);
    expect(await ok(b, 'GET', `/social/profiles/dana?as=${couple.id}`)).toMatchObject({ hidden: true, isMine: true });
    expect(await ok(b, 'GET', `/social/memories/${memory.id}?as=${couple.id}`)).toMatchObject({ isMine: true });
    await ok(a, 'PATCH', inCouple('/profile'), { visibility: 'public' });
    expect(await status(null, '/social/profiles/dana')).toBe(404);
    expect((await client.api(guest.cookie, 'POST', own(guest, `/follows/${dana.id}`))).status).toBe(404);
    await showAgain();
    const back = await everywhere();
    for (const kind of Object.keys(back)) expect(back[kind], kind).toEqual(all(back[kind], true));
  });

  test('a hidden profile is out of the comments and the followers of others', async () => {
    await hide('profile', friendly.id);
    const threads = await ok(null, 'GET', `/social/memories/${memory.id}/comments`);
    expect(threads.map((t) => t.text)).toEqual(['תודה לכולם']);
    expect((await ok(null, 'GET', `/social/memories/${memory.id}`)).tags).toEqual([]);
    expect((await ok(guest, 'GET', as(guest, '/profiles/dana'))).stats.followers).toBe(0);
    expect((await ok(a, 'GET', inCouple('/privacy'))).followers).toEqual([]);
    expect((await ok(a, 'GET', inCouple('/notifications/unread-count'))).count).toBe(0);
    await showAgain();
    expect((await ok(a, 'GET', inCouple('/privacy'))).followers).toHaveLength(1);
  });
});

test('what nobody else can see any more is closed without being shown', async () => {
  const secret = await client.createMemory(a, couple.id, { title: 'סוד שהתחרטנו עליו' });
  await ok(a, 'PATCH', inCouple(`/memories/${secret.id}/visibility`), { visibility: 'link' });
  const deleted = await ok(friend, 'POST', own(friend, '/comments'), { memoryId: memory.id, text: 'נמחק' });
  expect((await report(guest, 'memory', secret.id)).status).toBe(204);
  expect((await report(guest, 'comment', deleted.id)).status).toBe(204);
  await ok(a, 'PATCH', inCouple(`/memories/${secret.id}/visibility`), { visibility: 'private' });
  await ok(friend, 'DELETE', own(friend, `/comments/${deleted.id}`));

  const { output } = await decide();
  expect(output).toContain('2 reports were closed');
  expect(output).not.toContain('סוד');
  expect(await app.models.Report.count({ where: { status: 'open' } })).toBe(0);
});

test('text from the community cannot play tricks on the window', async () => {
  const text = '\u001b[2Jנעלם\u202e הפוך\nhidden';
  const tricky = await ok(friend, 'POST', own(friend, '/comments'), { memoryId: memory.id, text });
  await report(guest, 'comment', tricky.id);
  const { output } = await decide('l');
  expect(output).toContain('נעלם');
  expect(output).not.toMatch(/\u001b|\u202e/); // eslint-disable-line no-control-regex
});

test('undoing the migration shows everything again and keeps the rest as it was', async () => {
  const { sequelize } = app.models;
  const { up, down } = await import('../src/db/migrations/0016-reports.js');
  const context = { queryInterface: sequelize.getQueryInterface(), Sequelize: (await import('sequelize')).Sequelize };
  const tables = ['memories', 'memory_comments', 'stories', 'profiles'];
  const read = async () =>
    Promise.all(tables.map(async (t) => (await sequelize.query(`SELECT * FROM ${t} ORDER BY id`))[0]));
  const schema = async () => (await sequelize.query('SELECT name FROM sqlite_master ORDER BY name'))[0];
  const [before, names] = [await read(), await schema()];

  await down(context);
  const without = before.map((rows) => rows.map(({ hidden_at: _h, ...row }) => row));
  expect(await read()).toEqual(without);
  await up(context);
  expect(await read()).toEqual(without.map((rows) => rows.map((row) => ({ ...row, hidden_at: null }))));
  expect(await schema()).toEqual(names);
});

// Last in the file: after it, this address has to wait a minute.
test('reading the community is limited for each address, and photos are not counted', async () => {
  const read = () => status(null, '/social/profiles/dana');
  let answer = await read();
  // Twice the limit: the minute that is counted may begin again in the middle
  for (let i = 0; i < 600 && answer === 200; i++) answer = await read();
  expect(answer).toBe(429);
  expect(await status(null, `/social/photos/${dana.avatarPhotoId}/file`)).toBe(200);
  expect((await client.api(a.cookie, 'GET', inCouple('/memories'))).status).toBe(200);
});
