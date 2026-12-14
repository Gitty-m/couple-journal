import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from './helpers/app.js';
import { createClient, fixture } from './helpers/client.js';

// What a link to the app shows in WhatsApp and the like, and what search engines may list: only what a visitor who
// isn't signed in may see. Something private looks exactly like something that doesn't exist.
const PAGE =
  '<!doctype html><html><head><title>יומן זוגי</title></head><body><script src="/assets/a.js"></script></body></html>';
let app, client, dist, site, a, b, couple;

beforeAll(async () => {
  dist = await fs.mkdtemp(path.join(os.tmpdir(), 'zugi-dist-'));
  await fs.writeFile(path.join(dist, 'index.html'), PAGE);
  app = await startApp({ env: { CLIENT_DIST: dist } });
  client = createClient(app.baseUrl);
  site = app.baseUrl.replace('/api', '');
  a = await client.register('partner-a', { name: 'דנה' });
  b = await client.register('partner-b', { name: 'יואב' });
  couple = await client.pair(a, b);
  await client.ok(a.cookie, 'PATCH', `/spaces/${couple.id}/profile`, {
    handle: 'dana.yoav',
    visibility: 'public',
    bio: 'מטיילים & מצלמים',
  });
});
afterAll(async () => {
  await app.close();
  await fs.rm(dist, { recursive: true, force: true });
});

/** The page at this address, as a messaging app or a search engine gets it: with no cookie. */
async function open(address, headers = {}) {
  const response = await fetch(`${site}${address}`, { headers });
  return { status: response.status, html: await response.text(), headers: response.headers };
}
/** The meta tags of the page, as { name: content }, still escaped; without the app's version, which is on every page. */
const metaOf = (html) =>
  Object.fromEntries(
    [...html.matchAll(/<meta (?:name|property)="(?!app-version)([^"]+)" content="([^"]*)" \/>/g)].map((m) =>
      m.slice(1),
    ),
  );

async function share(data, visibility, { photo = true } = {}) {
  const photos = photo ? [(await client.uploadPhoto(a, couple.id)).id] : [];
  const memory = await client.createMemory(a, couple.id, { ...data, photoIds: photos });
  await setVisibility(memory, visibility);
  return { ...memory, photoId: photos[0] };
}
const setVisibility = (memory, visibility) =>
  client.ok(a.cookie, 'PATCH', `/spaces/${couple.id}/memories/${memory.id}/visibility`, { visibility });

describe('a memory', () => {
  const data = { title: 'שקיעה בחוף', date: '2026-05-01', place: 'בית ינאי', text: 'היה רוח,\nונשארנו   עד הסוף.' };

  test('public: its title, date, place, words and photo, and search engines may list it', async () => {
    const memory = await share(data, 'public');
    const { status, html, headers } = await open(`/m/${memory.id}?utm=whatsapp`);
    expect(status).toBe(200);
    expect(headers.get('cache-control')).toBe('no-cache');
    expect(html).toContain('<title>שקיעה בחוף · יומן זוגי</title>');
    expect(html).toContain('<script src="/assets/a.js"></script>');
    const meta = metaOf(html);
    expect(meta).toMatchObject({
      'og:title': 'שקיעה בחוף',
      'og:description': '1 במאי 2026 · בית ינאי · היה רוח, ונשארנו עד הסוף.',
      'og:url': `${site}/m/${memory.id}`,
      'og:image': `${site}/api/social/photos/${memory.photoId}/file?size=thumb`,
      'twitter:card': 'summary_large_image',
    });
    expect(meta).not.toHaveProperty('robots');

    const image = await fetch(meta['og:image']);
    expect(image.status).toBe(200);
    expect(image.headers.get('content-type')).toBe('image/jpeg');
  });

  test('shared by link: a preview, and nothing for search engines', async () => {
    const memory = await share(data, 'link', { photo: false });
    const meta = metaOf((await open(`/m/${memory.id}`)).html);
    expect(meta).toMatchObject({ 'og:title': 'שקיעה בחוף', robots: 'noindex', 'twitter:card': 'summary' });
    expect(meta).not.toHaveProperty('og:image');
  });

  test('private, deleted or unknown: the same answer, even to its owner', async () => {
    const hidden = await share(data, 'private');
    const deleted = await share(data, 'public');
    await client.ok(a.cookie, 'DELETE', `/spaces/${couple.id}/memories/${deleted.id}`);

    const nothing = await open('/m/00000000-0000-4000-8000-000000000000');
    expect(nothing.status).toBe(200);
    expect(metaOf(nothing.html)).toEqual({ robots: 'noindex' });
    expect(nothing.html).toContain('<title>יומן זוגי</title>');
    for (const address of [`/m/${hidden.id}`, `/m/${deleted.id}`, '/m/not-an-id', `/m/${hidden.id}/more`]) {
      const { status, html } = await open(address, { cookie: a.cookie });
      expect([status, html], address).toEqual([nothing.status, nothing.html]);
    }
  });

  test('what people write is text, never part of the page', async () => {
    const title = `"><script>alert(1)</script> $& $' 'חתונה' & עוד 💕`;
    const memory = await share({ ...data, title, text: '💕'.repeat(200) }, 'public');
    const { html } = await open(`/m/${memory.id}`);
    expect(html).not.toContain('<script>alert');
    expect(html.match(/<script/g)).toHaveLength(1);
    const meta = metaOf(html);
    expect(meta['og:title']).toBe(
      '&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt; $&amp; $&#39; &#39;חתונה&#39; &amp; עוד 💕',
    );
    // Cut by whole characters
    expect(meta['og:description'].endsWith(`${'💕'.repeat(140)}…`)).toBe(true);
    expect(meta['og:description']).not.toContain('💕'.repeat(141));
  });

  test('behind the https proxy, its addresses are https', async () => {
    const memory = await share(data, 'public');
    const { html } = await open(`/m/${memory.id}`, { 'x-forwarded-proto': 'https' });
    expect(metaOf(html)['og:url']).toMatch(/^https:\/\//);
    expect(metaOf(html)['og:image']).toMatch(/^https:\/\//);
  });
});

test('a public profile shows its name, its words and its picture; a private one nothing', async () => {
  const form = client.photoForm(await fixture('plain.jpg'));
  const profile = await client.ok(a.cookie, 'PUT', `/spaces/${couple.id}/profile/avatar`, form);
  const { html } = await open('/u/dana.yoav');
  const meta = metaOf(html);
  expect(meta).toMatchObject({
    'og:title': profile.displayName,
    'og:description': 'מטיילים &amp; מצלמים',
    'og:image': `${site}/api/social/photos/${profile.avatarPhotoId}/file?size=thumb`,
  });
  expect(meta).not.toHaveProperty('robots');
  expect((await fetch(meta['og:image'])).status).toBe(200);

  const own = await client.ok(b.cookie, 'GET', `/spaces/${b.spaceId}/profile`);
  expect((await open(`/u/${own.handle}`)).html).toBe((await open('/u/nobody-here')).html);
  expect(metaOf((await open('/u/nobody-here')).html)).toEqual({ robots: 'noindex' });
});

test.each(['/', '/login', '/memories', '/settings', '/m', '/u/'])('%s is not for search engines', async (address) => {
  expect(metaOf((await open(address)).html)).toEqual({ robots: 'noindex' });
});

// These hide what the tests above look at, so they come last.
test('when the profile goes private, a public memory says nothing; one shared by link still does', async () => {
  const listed = await share({ title: 'לכולם' }, 'public');
  const linked = await share({ title: 'בקישור' }, 'link');
  await client.ok(a.cookie, 'PATCH', `/spaces/${couple.id}/profile`, { visibility: 'private' });
  expect(metaOf((await open(`/m/${listed.id}`)).html)).toEqual({ robots: 'noindex' });
  expect(metaOf((await open(`/m/${linked.id}`)).html)).toMatchObject({ 'og:title': 'בקישור', robots: 'noindex' });

  await client.ok(a.cookie, 'PATCH', `/spaces/${couple.id}/profile`, { visibility: 'public' });
  expect(metaOf((await open(`/m/${listed.id}`)).html)['og:title']).toBe('לכולם');
  await client.ok(b.cookie, 'DELETE', '/couple');
  for (const address of [`/m/${listed.id}`, `/m/${linked.id}`, '/u/dana.yoav']) {
    expect(metaOf((await open(address)).html), address).toEqual({ robots: 'noindex' });
  }
});
