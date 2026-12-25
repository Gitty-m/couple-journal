import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// The promise the whole journal rests on: who sees a memory. A couple with a public profile owns one memory of each
// visibility, each with a photo, and four kinds of viewers look at them: a visitor who isn't signed in, a signed-in
// stranger, a follower, and a member (the partner who didn't create them).
const VIEWERS = ['anonymous', 'stranger', 'follower', 'member'];
let app, client, a, b, follower, stranger, couple, viewers;
const memories = {};

const setVisibility = (user, spaceId, memoryId, visibility) =>
  client.api(user.cookie, 'PATCH', `/spaces/${spaceId}/memories/${memoryId}/visibility`, { visibility });
const updateProfile = (user, spaceId, data) => client.ok(user.cookie, 'PATCH', `/spaces/${spaceId}/profile`, data);

/** Reads /social as this viewer (signed in, they look as the profile of their journal). */
const look = ({ user, as }, path) => client.api(user?.cookie, 'GET', `/social${path}${as ? `?as=${as}` : ''}`);

beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  a = await client.register('partner-a', { name: 'דנה' });
  b = await client.register('partner-b', { name: 'יואב' });
  follower = await client.register('follower');
  stranger = await client.register('stranger');
  couple = await client.pair(a, b);
  const profile = await updateProfile(a, couple.id, { handle: 'dana.yoav', visibility: 'public' });
  await client.ok(follower.cookie, 'POST', `/spaces/${follower.spaceId}/follows/${profile.id}`);

  // Each memory tells about an event, which is nobody else's business.
  const event = { title: 'דייט', type: 'date', date: '2025-05-01' };
  const { id: eventId } = await client.ok(a.cookie, 'POST', `/spaces/${couple.id}/events`, event);
  for (const visibility of ['private', 'link', 'public']) {
    const memory = await client.createMemoryWithPhoto(a, couple.id, {
      title: visibility,
      latitude: 32.08,
      longitude: 34.77,
    });
    if (visibility !== 'private') {
      const result = await setVisibility(a, couple.id, memory.id, visibility);
      if (result.status !== 200) throw new Error(`Couldn't make a memory ${visibility}: ${result.status}`);
    }
    await app.models.Memory.update({ eventId }, { where: { id: memory.id } });
    memories[visibility] = memory;
  }

  viewers = {
    anonymous: { user: null },
    stranger: { user: stranger, as: stranger.spaceId },
    follower: { user: follower, as: follower.spaceId },
    member: { user: b, as: couple.id },
  };
});
afterAll(() => app.close());

describe.each(VIEWERS)('%s', (name) => {
  const isMember = name === 'member';

  test.each([
    ['private', isMember ? 200 : 404],
    ['link', 200],
    ['public', 200],
  ])('a %s memory, its photo and its comments answer %i', async (visibility, status) => {
    const memory = memories[visibility];
    const result = await look(viewers[name], `/memories/${memory.id}`);
    expect(result.status).toBe(status);
    expect((await look(viewers[name], `/photos/${memory.photos[0].id}/file`)).status).toBe(status);
    expect((await look(viewers[name], `/memories/${memory.id}/comments`)).status).toBe(status);

    if (status === 200) {
      expect(result.data).toMatchObject({ id: memory.id, isMine: isMember, spaceId: isMember ? couple.id : null });
      // Exactly where it was taken stays in the journal, and so does the event it came from.
      expect(JSON.stringify(result.data)).not.toMatch(/latitude|longitude|event/i);
    }
  });

  test('the profile lists public memories only', async () => {
    const { data } = await look(viewers[name], '/profiles/dana.yoav/memories');
    expect(data.items.map((m) => m.id)).toEqual([memories.public.id]);
  });
});

test('explore shows the public memory to everyone; following shows it to followers', async () => {
  const feed = async (user, tab) =>
    (await client.ok(user.cookie, 'GET', `/spaces/${user.spaceId}/feed?tab=${tab}`)).items.map((m) => m.id);
  expect(await feed(stranger, 'explore')).toEqual([memories.public.id]);
  expect(await feed(stranger, 'following')).toEqual([]);
  expect(await feed(follower, 'following')).toEqual([memories.public.id]);
});

describe('private by default', () => {
  test("a private profile can't publish a memory, but can share one by link", async () => {
    const own = await client.ok(stranger.cookie, 'GET', `/spaces/${stranger.spaceId}/profile`);
    expect(own.visibility).toBe('private');
    expect(own.handle).toMatch(/^zugi\d+$/);
    expect((await look(viewers.anonymous, `/profiles/${own.handle}`)).status).toBe(404);

    const memory = await client.createMemory(stranger, stranger.spaceId);
    expect(memory.visibility).toBe('private');
    const refused = await setVisibility(stranger, stranger.spaceId, memory.id, 'public');
    expect(refused.status).toBe(409);
    expect(refused.data.error.details.code).toBe('profile_private');
    expect((await look(viewers.anonymous, `/memories/${memory.id}`)).status).toBe(404);

    expect((await setVisibility(stranger, stranger.spaceId, memory.id, 'link')).status).toBe(200);
    expect((await look(viewers.anonymous, `/memories/${memory.id}`)).status).toBe(200);
  });

  test("only the space's members choose who sees a memory", async () => {
    const { id } = memories.private;
    expect((await setVisibility(stranger, couple.id, id, 'link')).status).toBe(404);
    expect((await setVisibility(stranger, stranger.spaceId, id, 'link')).status).toBe(404);
    expect((await setVisibility(a, couple.id, id, 'everyone')).status).toBe(400);
    expect((await look(viewers.anonymous, `/memories/${id}`)).status).toBe(404);
  });

  test('looking "as" someone else\'s journal gives nothing', async () => {
    const asTheCouple = { user: stranger, as: couple.id };
    expect((await look(asTheCouple, `/memories/${memories.private.id}`)).status).toBe(404);
  });
});

// These change what the tests above look at, so they come last, in this order.
test.each(['link', 'public'])(
  'a %s memory that was hidden after a report is for its members only',
  async (visibility) => {
    const { id, photos } = memories[visibility];
    const answers = async (name) =>
      Promise.all(
        [`/memories/${id}`, `/photos/${photos[0].id}/file`, `/memories/${id}/comments`].map(
          async (path) => (await look(viewers[name], path)).status,
        ),
      );
    const hide = (hiddenAt) => app.models.Memory.update({ hiddenAt }, { where: { id } });
    await hide(new Date());
    for (const name of VIEWERS) expect(await answers(name), name).toEqual(Array(3).fill(name === 'member' ? 200 : 404));
    await hide(null);
    for (const name of VIEWERS) expect(await answers(name), name).toEqual([200, 200, 200]);
  },
);

describe('taking it back', () => {
  test('blocking hides both ways and drops the follow; unblocking shows again', async () => {
    const theirs = await updateProfile(follower, follower.spaceId, { handle: 'follower', visibility: 'public' });
    const block = `/spaces/${couple.id}/blocks/${theirs.id}`;
    await client.ok(a.cookie, 'POST', block);

    expect((await look(viewers.follower, '/profiles/dana.yoav')).status).toBe(404);
    expect((await look(viewers.follower, `/memories/${memories.public.id}`)).status).toBe(404);
    expect((await look(viewers.follower, `/memories/${memories.link.id}`)).status).toBe(404);
    expect((await look(viewers.member, '/profiles/follower')).status).toBe(404);
    expect((await look(viewers.stranger, '/profiles/dana.yoav')).status).toBe(200);

    await client.ok(a.cookie, 'DELETE', block);
    expect((await look(viewers.follower, '/profiles/dana.yoav')).status).toBe(200);
    expect(await client.ok(follower.cookie, 'GET', `/spaces/${follower.spaceId}/follows`)).toEqual([]);
  });

  test('when the couple disconnects, the profile and everything it shared disappear', async () => {
    await client.ok(b.cookie, 'DELETE', '/couple');
    for (const name of VIEWERS) {
      // The partner has no couple journal to look from any more.
      const viewer = name === 'member' ? { user: b, as: b.spaceId } : viewers[name];
      expect((await look(viewer, '/profiles/dana.yoav')).status, name).toBe(404);
      for (const memory of Object.values(memories)) {
        expect((await look(viewer, `/memories/${memory.id}`)).status, name).toBe(404);
        expect((await look(viewer, `/photos/${memory.photos[0].id}/file`)).status, name).toBe(404);
      }
    }
  });

  test('"make everything private" closes shared links', async () => {
    const memory = await client.createMemory(a, a.spaceId);
    await setVisibility(a, a.spaceId, memory.id, 'link');
    expect((await look(viewers.anonymous, `/memories/${memory.id}`)).status).toBe(200);
    await client.ok(a.cookie, 'POST', `/spaces/${a.spaceId}/privacy/lockdown`);
    expect((await look(viewers.anonymous, `/memories/${memory.id}`)).status).toBe(404);
  });

  test("...in both of the user's journals, whichever it was asked in, and never in anyone else's", async () => {
    const x = await client.register('lock-x');
    const y = await client.register('lock-y');
    const { id: ours } = await client.pair(x, y);
    const shared = { mine: [x, x.spaceId], ours: [x, ours], theirs: [y, y.spaceId] };
    const ids = {};
    for (const [name, [user, spaceId]] of Object.entries(shared)) {
      ids[name] = (await client.createMemory(user, spaceId)).id;
      await setVisibility(user, spaceId, ids[name], 'link');
    }
    const before = await client.ok(x.cookie, 'GET', `/spaces/${ours}/privacy`);
    expect(before).toMatchObject({ shared: [{ id: ids.ours }], sharedElsewhere: 1 });
    const after = await client.ok(x.cookie, 'POST', `/spaces/${ours}/privacy/lockdown`);
    expect(after).toMatchObject({ shared: [], sharedElsewhere: 0, profile: { visibility: 'private' } });
    const statuses = [];
    for (const id of [ids.mine, ids.ours, ids.theirs])
      statuses.push((await look(viewers.anonymous, `/memories/${id}`)).status);
    expect(statuses).toEqual([404, 404, 200]);
  });
});
