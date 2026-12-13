import fs from 'node:fs/promises';
import { expect, test } from 'vitest';

// What phones read to put the app on the home screen: the manifest (Android), and the tags in index.html (iOS).
const read = (path) => fs.readFile(new URL(`../${path}`, import.meta.url));
const manifest = JSON.parse(await read('public/manifest.webmanifest'));
const html = String(await read('index.html'));

/** A PNG's width and height are at fixed places in its header; color types 4 and 6 have transparency. */
async function pngInfo(src) {
  const png = await read(`public${src}`);
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  return { size: `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, transparent: [4, 6].includes(png[25]) };
}

test('the manifest opens the app full screen, in Hebrew, right to left', () => {
  expect(manifest).toMatchObject({
    name: 'יומן זוגי',
    short_name: 'יומן זוגי',
    lang: 'he',
    dir: 'rtl',
    start_url: '/',
    scope: '/',
    display: 'standalone',
  });
  expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
  expect(html).toContain(`<meta name="theme-color" content="${manifest.theme_color}" />`);
});

test('every icon exists in the size the manifest promises', async () => {
  expect(manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose ?? 'any'}`)).toEqual([
    '192x192 any',
    '512x512 any',
    '512x512 maskable',
  ]);
  for (const icon of manifest.icons) expect((await pngInfo(icon.src)).size).toBe(icon.sizes);
});

test('the iPhone icon is 180px with no transparency, which iOS would paint black', async () => {
  const [, src] = html.match(/<link rel="apple-touch-icon" href="([^"]+)"/);
  expect(await pngInfo(src)).toEqual({ size: '180x180', transparent: false });
});
