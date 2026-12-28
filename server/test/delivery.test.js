import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, fixture } from './helpers/client.js';

// How the built app and the API's answers travel: compressed, and kept by the browser for as long as is safe.
const SCRIPT = 'console.log("שלום");\n'.repeat(5000);
const PAGE = '<!doctype html><title>יומן זוגי</title><div id="root"></div>';

let app, client, dist;
beforeAll(async () => {
  dist = await fs.mkdtemp(path.join(os.tmpdir(), 'zugi-dist-'));
  await fs.mkdir(path.join(dist, 'assets'));
  await fs.writeFile(path.join(dist, 'index.html'), PAGE);
  await fs.writeFile(path.join(dist, 'assets/index-a1b2c3.js'), SCRIPT);
  await fs.writeFile(path.join(dist, 'assets/photo-d4e5f6.jpg'), await fixture('plain.jpg'));
  await fs.writeFile(path.join(dist, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  app = await startApp({ env: { CLIENT_DIST: dist } });
  client = createClient(app.baseUrl);
});
afterAll(async () => {
  await app.close();
  await fs.rm(dist, { recursive: true, force: true });
});

/** A GET that accepts gzip and returns the body as it traveled, not unpacked as fetch() would. */
const get = (url, headers = {}) =>
  new Promise((resolve, reject) => {
    const address = new URL(url, app.baseUrl);
    http
      .get(address, { headers: { 'accept-encoding': 'gzip', ...headers } }, async (res) => {
        const chunks = await res.toArray();
        resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) });
      })
      .on('error', reject);
  });

describe('the built app', () => {
  test('a script is compressed, and kept for a year since its name changes with its content', async () => {
    const { status, headers, body } = await get('/assets/index-a1b2c3.js');
    expect(status).toBe(200);
    expect(headers['content-encoding']).toBe('gzip');
    expect(body.length).toBeLessThan(SCRIPT.length / 10);
    expect(headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  test.each(['/', '/memories', '/u/someone'])('%s is the page itself, asked for again every time', async (url) => {
    const { status, headers, body } = await get(url);
    expect(status).toBe(200);
    // What else is in its head: link-previews.test.js.
    expect(String(body)).toContain('<title>יומן זוגי</title>');
    expect(String(body)).toContain('<div id="root"></div>');
    expect(headers['cache-control']).toBe('no-cache');
  });

  test('the page says which version it is, and the server which one it would give now', async () => {
    const versionOf = (html) => String(html).match(/<meta name="app-version" content="(\w+)" \/>/)[1];
    const asked = async () => JSON.parse((await get('/api/version')).body).version;
    const opened = versionOf((await get('/')).body);
    expect(await asked()).toBe(opened);

    await fs.writeFile(path.join(dist, 'index.html'), PAGE.replace('root', 'root2'));
    expect(await asked()).not.toBe(opened);
    expect(versionOf((await get('/memories')).body)).toBe(await asked());
    await fs.writeFile(path.join(dist, 'index.html'), PAGE);
    expect(await asked()).toBe(opened);
  });

  test('a script from an older version is 404, not a page', async () => {
    const { status, headers } = await get('/assets/index-old.js');
    expect(status).toBe(404);
    expect(headers['cache-control']).toBeUndefined();
  });

  test('a file whose name never changes is kept for a week', async () => {
    expect((await get('/favicon.svg')).headers['cache-control']).toBe('public, max-age=604800');
  });
});

describe('the API', () => {
  test('a long answer is compressed, a short one is not', async () => {
    const user = await client.register('reader');
    await client.createMemory(user, user.spaceId, { text: 'היה נהדר. '.repeat(200) });
    const { headers, body } = await get(`/api/spaces/${user.spaceId}/memories`, { cookie: user.cookie });
    expect(headers['content-encoding']).toBe('gzip');
    expect(body.length).toBeLessThan(1500);
    expect((await get('/api/health')).headers['content-encoding']).toBeUndefined();
  });

  test('an API address typed in the address bar opens the app, never the journal as text; its photos open as usual', async () => {
    const user = await client.register('typist');
    const memory = await client.createMemoryWithPhoto(user, user.spaceId, { title: 'סוד' });
    const page = { cookie: user.cookie, 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' };
    const typed = await get(`/api/spaces/${user.spaceId}/memories`, page);
    expect(typed.status).toBe(303);
    expect(typed.headers.location).toBe('/');
    expect(typed.body.toString()).not.toContain('סוד');
    const photo = await get(`/api/spaces/${user.spaceId}/photos/${memory.photos[0].id}/file`, page);
    expect(photo.status).toBe(200);
    expect(photo.headers['content-type']).toBe('image/jpeg');
    // The app's own requests are answered as always
    expect(
      (await get(`/api/spaces/${user.spaceId}/memories`, { cookie: user.cookie, 'sec-fetch-mode': 'cors' })).status,
    ).toBe(200);
  });

  test('the copy of everything comes from the button in the app, never from its address typed in the address bar', async () => {
    const user = await client.register('copy-typist');
    await client.createMemory(user, user.spaceId, { title: 'סוד' });
    const from = (site) => ({ cookie: user.cookie, 'sec-fetch-mode': 'navigate', 'sec-fetch-site': site });
    for (const site of ['none', 'cross-site', 'same-site']) {
      const typed = await get('/api/users/me/export', from(site));
      expect([site, typed.status, typed.headers.location]).toEqual([site, 303, '/']);
    }
    const pressed = await get('/api/users/me/export', from('same-origin'));
    expect(pressed.status).toBe(200);
    expect(pressed.headers['content-type']).toBe('application/zip');
    // A browser on a plain http address of the home network says neither
    expect((await get('/api/users/me/export', { cookie: user.cookie })).status).toBe(200);
  });

  test('photos travel as they are, and stay private', async () => {
    const user = await client.register('photographer');
    const memory = await client.createMemoryWithPhoto(user, user.spaceId);
    const url = `/api/spaces/${user.spaceId}/photos/${memory.photos[0].id}/file`;
    const { headers, body } = await get(url, { cookie: user.cookie });
    expect(headers['content-encoding']).toBeUndefined();
    expect(body.equals(await fs.readFile(path.join(app.config.uploads.dir, `${memory.photos[0].id}.jpg`)))).toBe(true);
    expect(headers['cache-control']).toBe('private, max-age=600');
    expect((await get('/assets/photo-d4e5f6.jpg')).headers['content-encoding']).toBeUndefined();
  });

  test("the API's answers are kept by no browser or proxy, and a photo is asked again after a short while", async () => {
    const user = await client.register('nothing-kept');
    expect((await get('/api/users/me', { cookie: user.cookie })).headers['cache-control']).toBe('private, no-store');
    expect((await get('/api/users/me')).headers['cache-control']).toBe('private, no-store'); // a 401 too
    const memory = await client.createMemoryWithPhoto(user, user.spaceId);
    const url = `/api/spaces/${user.spaceId}/photos/${memory.photos[0].id}/file?size=thumb`;
    const first = await get(url, { cookie: user.cookie });
    expect(first.headers.etag).toBeTruthy();
    const again = await get(url, { cookie: user.cookie, 'if-none-match': first.headers.etag });
    expect(again.status).toBe(304);
  });
});

test('the page never sends the browser to https for its own files, or Safari shows nothing on plain http', async () => {
  const policy = (await get('/')).headers['content-security-policy'];
  expect(policy).toContain("script-src 'self'");
  expect(policy).not.toContain('upgrade-insecure-requests');
});

test('every answer switches off browser features the app never uses', async () => {
  for (const url of ['/', '/assets/index-a1b2c3.js', '/api/health', '/api/nothing-here']) {
    expect((await get(url)).headers['permissions-policy']).toBe(
      'microphone=(self), camera=(), geolocation=(), payment=()',
    );
  }
});
