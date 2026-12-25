import fs from 'node:fs/promises';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// Deleting a memory or an event moves it to a trash for 30 days. Until it's restored it must not be found anywhere
// else, by anyone; restored, it comes back whole.
const DAY = 86_400_000;
let app, client, a, b, friend, other, couple;

const call = (user, method, path, body) => client.api(user?.cookie, method, path, body);
const ok = (user, method, path, body) => client.ok(user?.cookie, method, path, body);
const inCouple = (path) => `/spaces/${couple.id}${path}`;
const own = (user, path) => `/spaces/${user.spaceId}${path}`;
const ids = (items) => items.map((item) => item.id);
const filesOf = async (id) => (await fs.readdir(app.config.uploads.dir)).filter((name) => name.startsWith(id));
const trashOf = async (user, spaceId = couple.id) => ok(user, 'GET', `/spaces/${spaceId}/trash`);

beforeAll(async () => {
  app = await startApp({ env: { JWT_EXPIRES_IN: '90d' } }); // A test goes 30 days ahead, still signed in.
  client = createClient(app.baseUrl);
  a = await client.register('partner-a', { name: 'דנה' });
  b = await client.register('partner-b', { name: 'יואב' });
  friend = await client.register('friend');
  other = await client.register('other');
  couple = await client.pair(a, b);
});
afterAll(() => app.close());
afterEach(() => {
  vi.useRealTimers();
});

describe('a memory shared with the world', () => {
  let memory, photo, comment, friendProfile;

  /** Every way to reach the memory, as [what, whether it's there]. */
  async function everywhere() {
    const { id } = memory;
    const status = async (user, path) => (await call(user, 'GET', path)).status === 200;
    const listed = async (user, path, pick = (data) => data.items) =>
      ids(pick(await ok(user, 'GET', path))).includes(id);
    const aboutIt = ({ items }) => items.map((n) => n.memory).filter(Boolean);
    const privacy = await ok(a, 'GET', inCouple('/privacy'));
    const profile = await ok(friend, 'GET', '/social/profiles/dana.yoav');
    return {
      'the couple journal': await listed(b, inCouple('/memories'), (data) => data),
      'the personal journal': await listed(b, own(b, '/memories'), (data) => data),
      'its page in the journal': await status(b, inCouple(`/memories/${id}`)),
      'its page for members': await status(b, `/social/memories/${id}?as=${couple.id}`),
      'its link': await status(null, `/social/memories/${id}`),
      'its comments': await status(null, `/social/memories/${id}/comments`),
      'its photo, for others': await status(null, `/social/photos/${photo.id}/file`),
      'the profile': await listed(null, '/social/profiles/dana.yoav/memories'),
      "the profile's count": profile.stats.memories === 1,
      'where the friend is tagged': await listed(null, '/social/profiles/friend/tagged'),
      explore: await listed(other, own(other, '/feed?tab=explore')),
      following: await listed(friend, own(friend, '/feed?tab=following')),
      'the privacy center': ids(privacy.shared).includes(id),
      "the couple's notifications": await listed(a, inCouple('/notifications'), aboutIt),
      "the friend's notifications": await listed(friend, own(friend, '/notifications'), aboutIt),
      'the unread count': (await ok(a, 'GET', inCouple('/notifications/unread-count'))).count === 3, // follow, like, comment
      'the tag request': (await ok(other, 'GET', own(other, '/tags/requests'))).length === 1,
      "the tag request's count": (await ok(other, 'GET', own(other, '/privacy'))).pendingTags === 1,
      'what the friend saved': await listed(friend, '/users/me/activity/saved'),
      'what the friend liked': await listed(friend, '/users/me/activity/liked'),
      'its neighbor in the journal': (await ok(b, 'GET', inCouple(`/memories/${memory.older}`))).previousId === id,
      'its like and comment': await status(null, `/social/memories/${id}`).then(async (there) => {
        const { data } = await call(null, 'GET', `/social/memories/${id}`);
        return there && data.likeCount === 1 && data.commentCount === 1 && data.photos.length === 1;
      }),
    };
  }
  const all = (places, value) => Object.fromEntries(Object.keys(places).map((place) => [place, value]));

  beforeAll(async () => {
    const profile = await ok(a, 'PATCH', inCouple('/profile'), { handle: 'dana.yoav', visibility: 'public' });
    friendProfile = await ok(friend, 'PATCH', own(friend, '/profile'), { handle: 'friend', visibility: 'public' });
    const otherProfile = await ok(other, 'PATCH', own(other, '/profile'), { handle: 'other', visibility: 'public' });

    const older = await client.createMemory(a, couple.id, { title: 'לפני', date: '2024-01-01' });
    memory = { ...(await client.createMemoryWithPhoto(a, couple.id, { title: 'טיול לצפון' })), older: older.id };
    [photo] = memory.photos;
    await ok(a, 'PATCH', inCouple(`/memories/${memory.id}/visibility`), { visibility: 'public' });
    await ok(a, 'PUT', inCouple(`/memories/${memory.id}/tags`), { profileIds: [friendProfile.id, otherProfile.id] });
    const [request] = await ok(friend, 'GET', own(friend, '/tags/requests'));
    await ok(friend, 'POST', own(friend, `/tags/${request.id}/approve`));
    await ok(friend, 'POST', own(friend, `/follows/${profile.id}`));
    await ok(friend, 'POST', own(friend, `/likes/${memory.id}`));
    await ok(friend, 'PUT', `/users/me/activity/saved/${memory.id}`);
    comment = await ok(friend, 'POST', own(friend, '/comments'), { memoryId: memory.id, text: 'איזה יופי' });
    await ok(a, 'POST', inCouple('/stories'), { kind: 'memory', refMemoryId: memory.id, visibility: 'public' });
  });

  test('is everywhere, then nowhere once it is deleted, and back whole when it is restored', async () => {
    const places = await everywhere();
    expect(places).toEqual(all(places, true));

    expect((await call(a, 'DELETE', inCouple(`/memories/${memory.id}`))).status).toBe(204);
    expect(await everywhere()).toEqual(all(places, false));

    expect((await call(b, 'POST', inCouple(`/memories/${memory.id}/restore`))).status).toBe(200);
    expect(await everywhere()).toEqual(all(places, true));
    const { data } = await call(null, 'GET', `/social/memories/${memory.id}`);
    expect(data.tags.map((t) => t.handle)).toEqual(['friend']);
    expect(await trashOf(a)).toEqual({ memories: [], events: [], ideas: [], photos: [], media: [] });
  });

  test('in the trash, nothing can be done to it but restoring it', async () => {
    await ok(a, 'DELETE', inCouple(`/memories/${memory.id}`));
    const refused = [
      [a, 'PATCH', inCouple(`/memories/${memory.id}`), { title: 'אחר', revision: memory.revision }],
      [a, 'DELETE', inCouple(`/memories/${memory.id}`)],
      [a, 'POST', inCouple(`/memories/${memory.id}/move`), { spaceId: a.spaceId }],
      [a, 'PATCH', inCouple(`/memories/${memory.id}/visibility`), { visibility: 'link' }],
      [a, 'PUT', inCouple(`/memories/${memory.id}/tags`), { profileIds: [friendProfile.id] }],
      [a, 'POST', inCouple('/stories'), { kind: 'memory', refMemoryId: memory.id, visibility: 'private' }],
      [friend, 'POST', own(friend, `/likes/${memory.id}`)],
      [friend, 'PUT', `/users/me/activity/saved/${memory.id}`],
      [friend, 'POST', `/users/me/activity/viewed/${memory.id}`],
      [friend, 'POST', own(friend, '/comments'), { memoryId: memory.id, text: 'עוד אחת' }],
      [friend, 'POST', own(friend, `/comments/${comment.id}/like`)],
      [friend, 'DELETE', own(friend, `/comments/${comment.id}`)],
    ];
    for (const [user, method, path, body] of refused) {
      expect((await call(user, method, path, body)).status, `${method} ${path}`).toBe(404);
    }
    // Its stories are gone, and don't come back with it.
    expect(await ok(a, 'GET', inCouple('/stories'))).toEqual([]);
    await ok(a, 'POST', inCouple(`/memories/${memory.id}/restore`));
    expect(await ok(a, 'GET', inCouple('/stories'))).toEqual([]);
  });

  test('"make everything private" reaches the trash too: restoring does not share it again', async () => {
    await ok(a, 'DELETE', inCouple(`/memories/${memory.id}`));
    await ok(a, 'POST', inCouple('/privacy/lockdown'));
    await ok(a, 'POST', inCouple(`/memories/${memory.id}/restore`));
    expect((await call(null, 'GET', `/social/memories/${memory.id}`)).status).toBe(404);
    expect((await ok(a, 'GET', inCouple(`/memories/${memory.id}`))).visibility).toBe('private');
  });
});

describe('the trash', () => {
  const event = { title: 'יום הנישואין', type: 'anniversary', date: '2020-06-14', yearly: true, notes: 'פרחים' };

  test("both partners see what was deleted, who did it and how long is left; a partner's own stays theirs", async () => {
    const memory = await client.createMemoryWithPhoto(a, couple.id, { title: 'פיקניק' });
    const shared = await ok(a, 'POST', inCouple('/events'), event);
    const mine = await ok(a, 'POST', own(a, '/events'), { ...event, title: 'הפתעה' });
    await ok(b, 'DELETE', inCouple(`/memories/${memory.id}`));
    await ok(a, 'DELETE', inCouple(`/events/${shared.id}`));
    await ok(a, 'DELETE', own(a, `/events/${mine.id}`));

    for (const user of [a, b]) {
      const trash = await trashOf(user);
      expect(trash.memories).toHaveLength(1);
      expect(trash.memories[0]).toMatchObject({ id: memory.id, title: 'פיקניק', deletedByName: 'יואב', daysLeft: 30 });
      expect(ids(trash.memories[0].photos)).toEqual(ids(memory.photos));
      expect(trash.events).toHaveLength(1);
      expect(trash.events[0]).toMatchObject({ id: shared.id, deletedByName: 'דנה', daysLeft: 30 });
    }
    // Like the journal itself, the personal one shows the couple's too, and its own only to its owner.
    expect(ids((await trashOf(a, a.spaceId)).events)).toEqual([mine.id, shared.id]);
    expect(ids((await trashOf(b, b.spaceId)).events)).toEqual([shared.id]);
    // Members still see the photo (the trash shows it).
    const file = `/photos/${memory.photos[0].id}/file?size=thumb`;
    expect((await call(b, 'GET', inCouple(file))).status).toBe(200);

    expect(ids(await ok(a, 'GET', inCouple('/events')))).toEqual([]);
    await ok(b, 'POST', inCouple(`/events/${shared.id}/restore`));
    const [restored] = await ok(a, 'GET', inCouple('/events'));
    expect(restored).toMatchObject({ ...event, id: shared.id, deletedAt: null, deletedBy: null });
    await ok(a, 'POST', inCouple(`/memories/${memory.id}/restore`));
  });

  test('no one else sees it, restores from it or empties it', async () => {
    const memory = await client.createMemory(a, couple.id);
    const private_ = await client.createMemory(a, a.spaceId);
    await ok(a, 'DELETE', inCouple(`/memories/${memory.id}`));
    await ok(a, 'DELETE', own(a, `/memories/${private_.id}`));
    const attempts = [
      [friend, 'GET', inCouple('/trash')],
      [friend, 'POST', inCouple(`/memories/${memory.id}/restore`)],
      [friend, 'POST', own(friend, `/memories/${memory.id}/restore`)],
      [friend, 'DELETE', own(friend, `/trash/memories/${memory.id}`)],
      [b, 'POST', own(b, `/memories/${private_.id}/restore`)],
      [b, 'DELETE', inCouple(`/trash/memories/${private_.id}`)],
      [a, 'DELETE', inCouple('/trash/memories/not-an-id')],
      [a, 'POST', inCouple('/events/not-an-id/restore')],
    ];
    for (const [user, method, path] of attempts) {
      expect((await call(user, method, path)).status, `${method} ${path}`).toBe(404);
    }
    expect(ids((await trashOf(a, a.spaceId)).memories)).toEqual([private_.id, memory.id]);
  });

  test('"delete forever" removes it and its files at once, and only what is in the trash', async () => {
    const memory = await client.createMemoryWithPhoto(a, couple.id, { title: 'לתמיד' });
    const [photo] = memory.photos;
    expect((await call(a, 'DELETE', inCouple(`/trash/memories/${memory.id}`))).status).toBe(404);
    await ok(a, 'DELETE', inCouple(`/memories/${memory.id}`));
    expect(await filesOf(photo.id)).toHaveLength(2);

    expect((await call(a, 'DELETE', inCouple(`/trash/memories/${memory.id}`))).status).toBe(204);
    expect(await filesOf(photo.id)).toEqual([]);
    expect(await app.models.Photo.findByPk(photo.id)).toBeNull();
    expect(await app.models.Memory.findByPk(memory.id, { paranoid: false })).toBeNull();
    expect((await call(a, 'POST', inCouple(`/memories/${memory.id}/restore`))).status).toBe(404);

    const { id } = await ok(a, 'POST', inCouple('/events'), event);
    await ok(a, 'DELETE', inCouple(`/events/${id}`));
    await ok(a, 'DELETE', inCouple(`/trash/events/${id}`));
    expect(await app.models.Event.findByPk(id, { paranoid: false })).toBeNull();
  });

  test('after 30 days the cleanup deletes it for good, with its files', async () => {
    const { trashService } = await import('../src/services/trash.service.js');
    const memory = await client.createMemoryWithPhoto(a, a.spaceId, { title: 'ישן' });
    const kept = await client.createMemoryWithPhoto(a, a.spaceId, { title: 'נשאר' });
    const { id: eventId } = await ok(a, 'POST', own(a, '/events'), event);
    await ok(a, 'DELETE', own(a, `/memories/${memory.id}`));
    await ok(a, 'DELETE', own(a, `/events/${eventId}`));
    const deletedAt = Date.now();

    vi.useFakeTimers({ toFake: ['Date'], now: deletedAt + 29 * DAY });
    await trashService.removeExpired();
    expect((await trashOf(a, a.spaceId)).memories.find((m) => m.id === memory.id).daysLeft).toBe(1);
    expect(await filesOf(memory.photos[0].id)).toHaveLength(2);

    // Its time is up: gone from the trash even before the cleanup comes by.
    vi.setSystemTime(deletedAt + 30 * DAY);
    expect((await call(a, 'POST', own(a, `/memories/${memory.id}/restore`))).status).toBe(404);
    await trashService.removeExpired();
    expect(await trashOf(a, a.spaceId)).toEqual({ memories: [], events: [], ideas: [], photos: [], media: [] });
    expect(await filesOf(memory.photos[0].id)).toEqual([]);
    expect(await app.models.Memory.findByPk(memory.id, { paranoid: false })).toBeNull();
    expect(await app.models.Event.findByPk(eventId, { paranoid: false })).toBeNull();
    expect(await filesOf(kept.photos[0].id)).toHaveLength(2);
  });

  test("a couple's trash is hidden with the journal when they disconnect", async () => {
    const memory = await client.createMemory(a, couple.id, { title: 'של שנינו' });
    await ok(a, 'DELETE', inCouple(`/memories/${memory.id}`));
    await ok(b, 'DELETE', '/couple');
    expect((await call(a, 'GET', inCouple('/trash'))).status).toBe(404);
    expect(ids((await trashOf(a, a.spaceId)).memories)).not.toContain(memory.id);
    expect((await call(a, 'POST', inCouple(`/memories/${memory.id}/restore`))).status).toBe(404);
  });
});

test('undoing the migration brings the trash back to its members only, and keeps the indexes', async () => {
  const { sequelize } = app.models;
  const { up, down } = await import('../src/db/migrations/0013-trash.js');
  const context = { queryInterface: sequelize.getQueryInterface(), Sequelize: (await import('sequelize')).Sequelize };
  const memory = await client.createMemory(a, a.spaceId, { title: 'בסל' });
  await ok(a, 'PATCH', own(a, `/memories/${memory.id}/visibility`), { visibility: 'link' });
  await ok(a, 'DELETE', own(a, `/memories/${memory.id}`));
  const schema = async () =>
    (
      await sequelize.query(
        "SELECT name, sql FROM sqlite_master WHERE tbl_name IN ('memories', 'events') ORDER BY name",
      )
    )[0];
  const before = await schema();

  await down(context);
  const [[row]] = await sequelize.query(`SELECT * FROM memories WHERE id = '${memory.id}'`);
  expect(row.visibility).toBe('private');
  expect(row).not.toHaveProperty('deleted_at');
  await up(context);
  expect(ids(await schema().then((rows) => rows.map(({ name }) => ({ id: name }))))).toEqual(before.map((r) => r.name));
  expect((await call(a, 'GET', own(a, `/memories/${memory.id}`))).status).toBe(200);
});
