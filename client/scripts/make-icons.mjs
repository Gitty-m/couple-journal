// Draws the home screen icons in public/icons from the heart in public/favicon.svg.
// Run again only when the logo changes: `npm i --no-save sharp`, then `node client/scripts/make-icons.mjs`.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const PUBLIC = new URL('../public/', import.meta.url);
const BACKGROUND = '#f8e4dd'; // --bg
/** Where the heart sits in the 64×64 favicon. */
const HEART = { centerX: 32, centerY: 33.5, width: 51 };

/**
 * `heart`: its width, out of the icon's. `radius`: rounded corners, for launchers that show the image as it is.
 * iOS and Android's "maskable" cut the corners themselves, and maskable may lose all but the middle 80%.
 */
const ICONS = [
  { file: 'icon-192.png', size: 192, heart: 0.62, radius: 0.22 },
  { file: 'icon-512.png', size: 512, heart: 0.62, radius: 0.22 },
  { file: 'icon-maskable-512.png', size: 512, heart: 0.5, radius: 0 },
  { file: 'apple-touch-icon.png', size: 180, heart: 0.6, radius: 0 },
];

const favicon = await fs.readFile(new URL('favicon.svg', PUBLIC), 'utf8');
const drawing = favicon.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

await fs.mkdir(new URL('icons/', PUBLIC), { recursive: true });
for (const { file, size, heart, radius } of ICONS) {
  const scale = (size * heart) / HEART.width;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <rect width="${size}" height="${size}" rx="${size * radius}" fill="${BACKGROUND}"/>
    <g transform="translate(${size / 2} ${size / 2}) scale(${scale}) translate(${-HEART.centerX} ${-HEART.centerY})">${drawing}</g>
  </svg>`;
  const png = sharp(Buffer.from(svg));
  // iOS paints transparent pixels black, so full-bleed icons carry no transparency at all.
  if (!radius) png.flatten({ background: BACKGROUND });
  await png.png({ compressionLevel: 9 }).toFile(fileURLToPath(new URL(`icons/${file}`, PUBLIC)));
  console.log(`✓ ${file}`);
}
