import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

// Place names come from OpenStreetMap. Here it's on, but what would be sent there stays in the test.
const asked = [];
const realFetch = globalThis.fetch;

let app, client, user;
beforeAll(async () => {
  vi.stubGlobal('fetch', (url, options) => {
    if (!String(url).startsWith('https://nominatim.openstreetmap.org/')) return realFetch(url, options);
    asked.push({ params: Object.fromEntries(new URL(url).searchParams), options });
    return Promise.resolve(Response.json({ address: { city: 'חיפה', country: 'ישראל', country_code: 'il' } }));
  });
  app = await startApp({ env: { GEOCODING: 'on', GEOCODING_USER_AGENT: 'test-app' } });
  client = createClient(app.baseUrl);
  user = await client.register('traveler');
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await app.close();
});

const placeOf = async (meta) => {
  const photo = await client.uploadPhoto(user, user.spaceId, meta);
  return client.ok(user.cookie, 'GET', `/spaces/${user.spaceId}/photos/${photo.id}/place`);
};

test('only the area of a photo is sent to learn its place, never the exact spot or who asks', async () => {
  expect(await placeOf({ latitude: 32.794123, longitude: 34.989571 })).toEqual({ place: 'חיפה' });
  expect(asked).toHaveLength(1);
  expect(asked[0].params).toEqual({
    lat: '32.79',
    lon: '34.99',
    format: 'jsonv2',
    zoom: '10',
    'accept-language': 'he',
  });
  expect(asked[0].options.headers).toEqual({ 'User-Agent': 'test-app' });

  // A photo from the next street needs no second question
  expect(await placeOf({ latitude: 32.7911, longitude: 34.9921 })).toEqual({ place: 'חיפה' });
  expect(asked).toHaveLength(1);
});

test('a photo without a location asks nothing', async () => {
  const before = asked.length;
  expect(await placeOf({})).toEqual({ place: null });
  expect(asked).toHaveLength(before);
});
