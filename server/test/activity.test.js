import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// "הפעילות שלי": what each person viewed, liked, shared and saved. It's theirs alone, their partner included, and what
// they can't see anymore isn't in it.
let app, client, a, b, friend, couple, memory;

const ok = (user, method, path, body) => client.ok(user.cookie, method, path, body);
const call = (user, method, path, body) => client.api(user?.cookie, method, path, body);
const list = async (user, name, query = `?as=${user.spaceId}`) => ok(user, 'GET', `/users/me/activity/${name}${query}`);
const titles = async (user, name) => (await list(user, name)).items.map((item) => item.title);
const view = (user, id) => call(user, 'POST', `/users/me/activity/viewed/${id}`);
const save = (user, id) => call(user, 'PUT', `/users/me/activity/saved/${id}`);
const unsave = (user, id) => call(user, 'DELETE', `/users/me/activity/saved/${id}`);
const inCouple = (path) => `/spaces/${couple.id}${path}`;
const setVisibility = (user, id, visibility) =>
  ok(user, 'PATCH', inCouple(`/memories/${id}/visibility`), { visibility });

beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('partner-a', { name: 'דנה' });
  b = await client.register('partner-b', { name: 'יואב' });
  friend = await client.register('friend', { name: 'חבר' });
  couple = await client.pair(a, b);
  await ok(a, 'PATCH', inCouple('/profile'), { visibility: 'public' });
});
afterAll(() => app.close());
beforeEach(async () => {
  for (const model of ['UserMemory', 'MemoryLike', 'Block']) await app.models[model].destroy({ where: {} });
  await app.models.Memory.destroy({ where: {}, force: true });
  memory = await client.createMemoryWithPhoto(a, couple.id, { title: 'הים בלילה' });
});

test('signed out there is no such list, and an unknown one is not found', async () => {
  expect((await call(null, 'GET', '/users/me/activity/saved')).status).toBe(401);
  expect((await call(a, 'GET', '/users/me/activity/everything')).status).toBe(404);
  expect((await call(a, 'GET', '/users/me/activity/constructor')).status).toBe(404);
});

describe('saved', () => {
  test('a bookmark is there until it is removed, with what the memory needs to be recognized', async () => {
    expect((await save(a, memory.id)).status).toBe(204);
    expect((await save(a, memory.id)).status).toBe(204);
    const { items, nextBefore } = await list(a, 'saved');
    expect(nextBefore).toBeNull();
    expect(items).toEqual([
      {
        id: memory.id,
        at: expect.any(String),
        title: 'הים בלילה',
        date: memory.date,
        place: memory.place,
        mood: memory.mood,
        coverPhotoId: memory.photos[0].id,
        spaceId: couple.id,
        profile: null,
      },
    ]);
    expect((await unsave(a, memory.id)).status).toBe(204);
    expect(await titles(a, 'saved')).toEqual([]);
  });

  test('the partner finds no sign of it, in anything the server tells them', async () => {
    await save(a, memory.id);
    await view(a, memory.id);
    const told = [];
    for (const path of [
      '/users/me',
      '/spaces',
      inCouple('/memories'),
      inCouple(`/memories/${memory.id}`),
      inCouple('/notifications'),
      inCouple('/privacy'),
      `/spaces/${b.spaceId}/memories`,
      `/social/memories/${memory.id}?as=${couple.id}`,
    ])
      told.push(JSON.stringify(await ok(b, 'GET', path)));
    expect(told.join()).not.toContain('"savedByMe":true');
    expect(told.join()).not.toMatch(/viewed|bookmark|user_memories/i);
    for (const name of ['saved', 'viewed', 'liked', 'shared']) expect(await titles(b, name)).toEqual([]);
    // While the one who saved it sees it everywhere
    expect((await ok(a, 'GET', inCouple('/memories')))[0].savedByMe).toBe(true);
    expect((await ok(a, 'GET', inCouple(`/memories/${memory.id}`))).savedByMe).toBe(true);
    expect((await ok(a, 'GET', `/social/memories/${memory.id}?as=${couple.id}`)).savedByMe).toBe(true);
  });

  test('what cannot be seen cannot be saved or viewed, and looks like what does not exist', async () => {
    const unknown = await save(friend, '00000000-0000-4000-8000-000000000000');
    const hidden = await save(friend, memory.id);
    expect(hidden.status).toBe(404);
    expect(hidden.data).toEqual(unknown.data);
    expect((await view(friend, memory.id)).status).toBe(404);
    expect(await app.models.UserMemory.count()).toBe(0);
  });

  test('losing access takes it off the list, and getting it back returns it', async () => {
    await setVisibility(a, memory.id, 'link');
    await save(friend, memory.id);
    const { items } = await list(friend, 'saved');
    expect(items).toMatchObject([{ id: memory.id, spaceId: null, profile: { kind: 'couple' } }]);
    await setVisibility(a, memory.id, 'private');
    expect(await list(friend, 'saved')).toEqual({ items: [], nextBefore: null });
    expect((await unsave(friend, '00000000-0000-4000-8000-000000000000')).status).toBe(204);
    await setVisibility(a, memory.id, 'public');
    expect(await titles(friend, 'saved')).toEqual(['הים בלילה']);

    const { id } = await ok(a, 'GET', inCouple('/profile'));
    await ok(friend, 'POST', `/spaces/${friend.spaceId}/blocks/${id}`);
    expect(await titles(friend, 'saved')).toEqual([]);
    // Unsaved also while it can't be seen
    expect((await unsave(friend, memory.id)).status).toBe(204);
    expect(await app.models.UserMemory.count({ where: { kind: 'saved' } })).toBe(0);
  });
});

describe('viewed', () => {
  test('opening a memory puts it first, once', async () => {
    const other = await client.createMemory(a, couple.id, { title: 'פיקניק' });
    for (const { id } of [memory, other, memory]) expect((await view(a, id)).status).toBe(204);
    expect(await titles(a, 'viewed')).toEqual(['הים בלילה', 'פיקניק']);
  });

  test('reading the lists and the memory itself is not a view', async () => {
    await ok(a, 'GET', inCouple('/memories'));
    await ok(a, 'GET', inCouple(`/memories/${memory.id}`));
    await ok(a, 'GET', `/social/memories/${memory.id}`);
    expect(await titles(a, 'viewed')).toEqual([]);
  });

  test('switched off, nothing more is kept; clearing it leaves the likes and the bookmarks', async () => {
    await view(a, memory.id);
    await save(a, memory.id);
    await ok(a, 'POST', inCouple(`/likes/${memory.id}`));
    expect((await ok(a, 'PATCH', '/users/me', { keepViews: false })).user.keepViews).toBe(false);
    const other = await client.createMemory(a, couple.id, { title: 'פיקניק' });
    expect((await view(a, other.id)).status).toBe(204);
    expect(await titles(a, 'viewed')).toEqual(['הים בלילה']);

    expect((await call(a, 'DELETE', '/users/me/activity/viewed')).status).toBe(204);
    expect(await titles(a, 'viewed')).toEqual([]);
    expect(await titles(a, 'saved')).toEqual(['הים בלילה']);
    expect(await titles(a, 'liked')).toEqual(['הים בלילה']);
    await ok(a, 'PATCH', '/users/me', { keepViews: true });
  });
});

describe('liked', () => {
  test('the couple likes together, and only the one who pressed has it', async () => {
    await ok(a, 'POST', inCouple(`/likes/${memory.id}`));
    expect(await titles(a, 'liked')).toEqual(['הים בלילה']);
    expect(await titles(b, 'liked')).toEqual([]);
    await ok(b, 'DELETE', inCouple(`/likes/${memory.id}`));
    expect(await titles(a, 'liked')).toEqual([]);
  });

  test('a like from both of one’s journals is one line', async () => {
    await ok(a, 'POST', inCouple(`/likes/${memory.id}`));
    await ok(a, 'POST', `/spaces/${a.spaceId}/likes/${memory.id}`);
    expect(await titles(a, 'liked')).toEqual(['הים בלילה']);
  });

  test('an older like of the couple’s, with no one known to have pressed, is in neither list', async () => {
    const { id: profileId } = await ok(a, 'GET', inCouple('/profile'));
    await app.models.MemoryLike.create({ profileId, memoryId: memory.id });
    for (const user of [a, b]) expect(await titles(user, 'liked')).toEqual([]);
  });
});

describe('shared', () => {
  test('bringing a memory to the couple journal, by whoever did it', async () => {
    const mine = await client.createMemory(a, a.spaceId, { title: 'רק שלי' });
    expect(await titles(a, 'shared')).toEqual([]);
    await ok(a, 'POST', `/spaces/${a.spaceId}/memories/${mine.id}/move`, { spaceId: couple.id });
    expect(await titles(a, 'shared')).toEqual(['רק שלי']);
    expect(await titles(b, 'shared')).toEqual([]);
    // Back in the personal journal it isn't shared anymore
    await ok(a, 'POST', inCouple(`/memories/${mine.id}/move`), { spaceId: a.spaceId });
    expect(await titles(a, 'shared')).toEqual([]);
  });

  test('letting others see it, for as long as they can', async () => {
    // Only its writer shares it outside the journal (partner-rules.test.js); either makes it private.
    await setVisibility(a, memory.id, 'link');
    expect(await titles(a, 'shared')).toEqual(['הים בלילה']);
    expect(await titles(b, 'shared')).toEqual([]);
    await setVisibility(b, memory.id, 'private');
    expect(await titles(a, 'shared')).toEqual([]);
  });
});

test('a long list comes in pages, with nothing twice and nothing missing', async () => {
  const start = Date.now();
  const { id: userId } = (await ok(a, 'GET', '/users/me')).user;
  const expected = [];
  for (let i = 0; i < 65; i += 1) {
    const { id } = await app.models.Memory.create({ spaceId: couple.id, title: `מספר ${i}`, date: '2025-05-01' });
    await app.models.UserMemory.create({ userId, kind: 'saved', memoryId: id, at: new Date(start - i) });
    expected.push(`מספר ${i}`);
  }
  const found = [];
  let before = null;
  do {
    const page = await list(a, 'saved', before ? `?before=${encodeURIComponent(before)}` : '');
    found.push(...page.items.map((item) => item.title));
    before = page.nextBefore;
  } while (before);
  expect(found).toEqual(expected);
});

test('the migration can be reverted, and knows who pressed only on likes from a personal journal', async () => {
  const { sequelize } = app.models;
  const { up, down } = await import('../src/db/migrations/0021-activity.js');
  const context = { queryInterface: sequelize.getQueryInterface(), Sequelize: (await import('sequelize')).Sequelize };
  const rows = (sql) => sequelize.query(sql, { type: 'SELECT' });
  // A column added back comes last, after columns of later migrations: the users table is compared by its columns.
  const columnsOf = (sql) =>
    sql
      ?.replace(/^[^(]*\(|\)$/g, '')
      .split(', ')
      .sort();
  const schema = async () =>
    (
      await rows(
        "SELECT name, sql FROM sqlite_master WHERE tbl_name IN ('memory_likes', 'users', 'user_memories') ORDER BY name",
      )
    ).map(({ name, sql }) => ({ name, sql: name === 'users' ? columnsOf(sql) : sql }));
  const mine = await client.createMemory(a, a.spaceId, { title: 'רק שלי' });
  await ok(a, 'POST', `/spaces/${a.spaceId}/likes/${mine.id}`);
  const { id: profileId } = await app.models.Profile.findOne({ where: { spaceId: couple.id } });
  const { user } = await ok(a, 'GET', '/users/me');
  await app.models.MemoryLike.create({ profileId, memoryId: mine.id, userId: user.id });

  const before = await schema();
  await down(context);
  expect((await schema()).some(({ name }) => name === 'user_memories')).toBe(false);
  await up(context);
  expect(await schema()).toEqual(before);
  const likes = await app.models.MemoryLike.findAll({ raw: true });
  expect(likes).toHaveLength(2);
  for (const like of likes) expect(like.userId).toBe(like.profileId === profileId ? null : user.id);
  expect(await rows('PRAGMA foreign_key_check')).toEqual([]);
});

// Last in the file: there is no couple journal after it.
test('after disconnecting, what was in the couple journal is in no one’s list', async () => {
  await save(a, memory.id);
  await view(b, memory.id);
  await ok(a, 'DELETE', '/couple');
  expect(await titles(a, 'saved')).toEqual([]);
  expect(await titles(b, 'viewed')).toEqual([]);
});
