// Makes the globe's pictures of the Earth in src/features/places/earth from NASA's satellite images (GIBS, free to use).
// Run again only to change them: `node client/scripts/make-earth.mjs <a folder for the downloads>`.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = fileURLToPath(new URL('../src/features/places/earth/', import.meta.url));
const GIBS =
  'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&SRS=EPSG:4326&FORMAT=image/jpeg&STYLES=';
const LAYERS = {
  day: { layer: 'BlueMarble_ShadedRelief_Bathymetry' },
  night: { layer: 'VIIRS_Black_Marble', time: '2016-01-01' },
  cloud: { layer: 'VIIRS_SNPP_CorrectedReflectance_TrueColor', time: '2025-09-22' },
};
const downloads = process.argv[2];
if (!downloads) throw new Error('Say where to keep the downloads.');

/** One piece of a layer: `box` is [west, south, east, north] in degrees, and `size` its pixels. Downloaded once. */
async function piece(kind, box, [width, height]) {
  const file = path.join(downloads, `${kind}_${box.join('_')}_${width}x${height}.jpg`);
  const saved = await fs.readFile(file).catch(() => null);
  if (saved) return saved;
  const { layer, time } = LAYERS[kind];
  const response = await fetch(
    `${GIBS}&LAYERS=${layer}&BBOX=${box}&WIDTH=${width}&HEIGHT=${height}${time ? `&TIME=${time}` : ''}`,
  );
  if (!response.ok || !response.headers.get('content-type').startsWith('image/')) throw new Error(`No ${file}`);
  const image = Buffer.from(await response.arrayBuffer());
  await fs.writeFile(file, image);
  return image;
}

/** A layer between `box`'s edges, put together from pieces of `step` degrees at `scale` pixels a degree. */
async function picture(kind, [west, south, east, north], step, scale) {
  const parts = [];
  for (let lat = south; lat < north; lat += step)
    for (let lng = west; lng < east; lng += step) {
      const box = [lng, lat, Math.min(lng + step, east), Math.min(lat + step, north)];
      const size = [(box[2] - box[0]) * scale, (box[3] - box[1]) * scale].map(Math.round);
      const input = await piece(kind, box, size);
      parts.push({ input, left: Math.round((lng - west) * scale), top: Math.round((north - box[3]) * scale) });
    }
  const [width, height] = [(east - west) * scale, (north - south) * scale].map(Math.round);
  const whole = sharp({ create: { width, height, channels: 3, background: '#000' }, limitInputPixels: false });
  return sharp(await whole.composite(parts).png().toBuffer(), { limitInputPixels: false });
}

/** One number for each pixel, as a gray picture: `value(r, g, b, latitude)` from 0 to 255. */
async function gray(image, value) {
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < out.length; i++) {
    const latitude = 90 - (Math.floor(i / info.width) / info.height) * 180;
    const at = i * info.channels;
    out[i] = Math.max(0, Math.min(255, value(data[at], data[at + 1], data[at + 2], latitude)));
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 1 } });
}

async function save(image, name, quality) {
  const { size } = await image.webp({ quality, effort: 6 }).toFile(path.join(OUT, name));
  console.log(`✓ ${name} ${Math.round(size / 1024)} KB`);
}

const WORLD = [-180, -90, 180, 90];
await fs.mkdir(downloads, { recursive: true });
await fs.mkdir(OUT, { recursive: true });

const day = await picture('day', WORLD, 90, 2048 / 90);
await save(day.clone(), 'day-8k.webp', 80);
await save(day.clone().resize(4096), 'day-4k.webp', 80);

// The lights alone: what is brighter and warmer than the moonlit land
const night = await picture('night', WORLD, 90, 2048 / 90);
const lights = await gray(night.resize(4096), (r, g, b) => ((r + g) / 2 - b * 0.6 - 7) * 2.4);
await save(lights, 'lights.webp', 75);

// Clouds are what is white on a real day. The ice near the poles is white too, so it fades out there.
const sky = await picture('cloud', WORLD, 90, 2048 / 90);
const clouds = await gray(sky.resize(4096), (r, g, b, latitude) => {
  const white = Math.min(r, g, b) - (Math.max(r, g, b) - Math.min(r, g, b)) * 1.6;
  const poles = Math.min(1, Math.max(0, (66 - Math.abs(latitude)) / 14));
  return (white - 84) * 1.5 * poles;
});
await save(clouds.blur(0.6), 'clouds.webp', 62);

// Finer pictures for coming close: Israel and its neighbors (500 m a pixel), and Europe with the Mediterranean
await save(await picture('day', [28, 26, 40, 38], 12, 240), 'levant.webp', 82);
await save(await picture('day', [-12, 30, 52, 62], 16, 80), 'europe.webp', 76);
