import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, fixture } from './helpers/client.js';

// The parts of the community that can be switched off: stories, tags and explore. The app starts with all three off.
// Then each is switched off on its own, over content that was made while it was on, and on again.
let app, client, host, fan, hostProfile, fanProfile, memory, story, features;

const own = (user, path) => `/spaces/${user.spaceId}${path}`;
const ok = (user, method, path, body) => client.ok(user?.cookie, method, path, body);
const status = async (user, method, path, body) => (await client.api(user?.cookie, method, path, body)).status;
const ids = (items) => items.map((item) => item.id);
const newsTypes = async (user) =>
  (await ok(user, 'GET', own(user, '/notifications'))).items.map((n) => `${n.type}${n.story ? ' in a story' : ''}`);
const unread = async (user) => (await ok(user, 'GET', own(user, '/notifications/unread-count'))).count;

/** Every address of each feature, as [method, path]. Asked while it is off. */
const addresses = () => ({
  stories: [
    ['GET', own(fan, '/stories')],
    ['POST', own(fan, '/stories')],
    ['POST', own(fan, `/stories/${story.id}/views`)],
    ['DELETE', own(host, `/stories/${story.id}`)],
    ['GET', '/social/profiles/host/stories'],
  ],
  tags: [
    ['GET', own(fan, '/tags/requests')],
    ['PUT', own(host, `/memories/${memory.id}/tags`)],
    ['GET', '/social/profiles/fan/tagged'],
  ],
  explore: [
    ['GET', own(fan, '/feed?tab=explore')],
    ['GET', '/social/profiles'],
  ],
});

/** Everything that was made before anything was switched off, as the fan and a visitor find it. */
async function everything() {
  const post = await ok(null, 'GET', `/social/memories/${memory.id}`);
  const profile = await ok(fan, 'GET', `/social/profiles/host?as=${fan.spaceId}`);
  return {
    news: (await newsTypes(fan)).sort(),
    unread: await unread(fan),
    tagsOnTheMemory: ids(post.tags),
    stories: profile.stories.count,
    storyPhoto: await status(null, 'GET', `/social/photos/${story.photoId}/file`),
    following: ids((await ok(fan, 'GET', own(fan, '/feed?tab=following'))).items),
    waitingTags: (await ok(fan, 'GET', own(fan, '/privacy'))).pendingTags,
  };
}
const ALL = () => ({
  news: ['recommend in a story', 'tag', 'tag in a story'],
  unread: 3,
  tagsOnTheMemory: [fanProfile.id],
  stories: 2,
  storyPhoto: 200,
  following: [memory.id],
  waitingTags: 1,
});

beforeAll(async () => {
  app = await startApp({ env: { FEATURE_STORIES: 'off', FEATURE_TAGS: 'off', FEATURE_EXPLORE: 'off' } });
  features = app.config.features;
  client = createClient(app.baseUrl);
  host = await client.register('host');
  fan = await client.register('fan');
  const config = await ok(null, 'GET', '/auth/config');
  expect(config.features).toEqual({ stories: false, tags: false, explore: false });

  Object.assign(features, { stories: true, tags: true, explore: true });
  hostProfile = await ok(host, 'PATCH', own(host, '/profile'), { handle: 'host', visibility: 'public' });
  fanProfile = await ok(fan, 'PATCH', own(fan, '/profile'), { handle: 'fan', visibility: 'public' });
  await ok(fan, 'POST', own(fan, `/follows/${hostProfile.id}`));
  memory = await client.createMemory(host, host.spaceId);
  await ok(host, 'PATCH', own(host, `/memories/${memory.id}/visibility`), { visibility: 'public' });
  await ok(host, 'PUT', own(host, `/memories/${memory.id}/tags`), { profileIds: [fanProfile.id] });
  const [request] = await ok(fan, 'GET', own(fan, '/tags/requests'));
  await ok(fan, 'POST', own(fan, `/tags/${request.id}/approve`));
  const tagged = { kind: 'photo', visibility: 'public', tagProfileIds: fanProfile.id };
  story = await ok(host, 'POST', own(host, '/stories'), client.photoForm(await fixture('with-gps.jpg'), tagged));
  await ok(host, 'POST', own(host, '/stories'), {
    kind: 'profile',
    refProfileId: fanProfile.id,
    visibility: 'public',
  });
});
afterAll(() => app.close());
beforeEach(() => Object.assign(features, { stories: true, tags: true, explore: true }));

test('with everything on, all of it is there', async () => {
  expect(await everything()).toEqual(ALL());
});

describe.each(['stories', 'tags', 'explore'])('%s switched off', (feature) => {
  test('its addresses do not exist, and those of the others do', async () => {
    features[feature] = false;
    expect((await ok(null, 'GET', '/auth/config')).features).toEqual({
      stories: true,
      tags: true,
      explore: true,
      [feature]: false,
    });
    for (const [name, list] of Object.entries(addresses())) {
      for (const [method, path] of list) {
        const user = path.startsWith(own(host, '')) ? host : fan;
        // The others are only read here, so nothing they have changes.
        if (name === feature) expect(await status(user, method, path), `${method} ${path}`).toBe(404);
        else if (method === 'GET') expect(await status(user, method, path), `${method} ${path}`).toBe(200);
      }
    }
  });

  test('nothing else mentions it, and switched on again all of it is back', async () => {
    features[feature] = false;
    const off = {
      stories: { news: ['tag'], unread: 1, stories: 0, storyPhoto: 404, waitingTags: 0 },
      tags: { news: ['recommend in a story'], unread: 1, tagsOnTheMemory: [], waitingTags: 0 },
      explore: {},
    };
    expect(await everything()).toEqual({ ...ALL(), ...off[feature] });
    features[feature] = true;
    expect(await everything()).toEqual(ALL());
  });
});

test('without stories, a tag in a story is not waiting for an answer, and a story cannot be reported', async () => {
  expect(await ok(fan, 'GET', own(fan, '/tags/requests'))).toHaveLength(1);
  features.stories = false;
  expect(await ok(fan, 'GET', own(fan, '/tags/requests'))).toEqual([]);
  const report = { targetType: 'story', targetId: story.id, reason: 'spam' };
  expect(await status(fan, 'POST', own(fan, '/reports'), report)).toBe(404);
});

test('without tags, a story goes up with none', async () => {
  features.tags = false;
  const body = { kind: 'text', text: 'בוקר טוב', visibility: 'public', tagProfileIds: [fanProfile.id] };
  const { id, tags } = await ok(host, 'POST', own(host, '/stories'), body);
  expect(tags).toEqual([]);
  features.tags = true;
  const shown = await ok(host, 'GET', `/social/profiles/host/stories?as=${host.spaceId}`);
  expect(shown.find((s) => s.id === id).tags).toEqual([]);
});

test('without explore, a profile still opens by its address, and tags stay', async () => {
  features.explore = false;
  expect(await status(null, 'GET', '/social/profiles/host')).toBe(200);
  expect(await status(null, 'GET', '/social/profiles/host/memories')).toBe(200);
  expect((await ok(null, 'GET', '/social/profiles/fan/tagged')).items).toHaveLength(1);
});
