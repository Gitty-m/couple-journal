import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient } from './helpers/client.js';

let app, client, user;
beforeAll(async () => {
  app = await startApp();
  client = createClient(app.baseUrl);
  user = await client.register('traveller');
});
afterAll(() => app.close());

const tile = (cookie, path) => client.api(cookie, 'GET', `/map/tiles/${path}`);

test('tiles are for signed-in users only', async () => {
  expect((await tile(null, '1/0/0')).status).toBe(401);
});

test('with tiles turned off, a valid tile is 404', async () => {
  expect((await tile(user.cookie, '1/0/0')).status).toBe(404);
});

test('coordinates that are off the map or not numbers are 404', async () => {
  for (const path of ['20/0/0', '1/2/0', '1/0/2', '1/-1/0', 'a/b/c', '1/0/0.png', '1/0/..%2F..%2Ftest.sqlite']) {
    expect((await tile(user.cookie, path)).status, path).toBe(404);
  }
});
