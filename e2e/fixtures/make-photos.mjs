// Draws the six photos the import test uses. Run again only to change them:
// `npm i --no-save sharp`, then `node e2e/fixtures/make-photos.mjs`.
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const GALILEE = { lat: 32.8, lng: 35.5 };
const EILAT = { lat: 29.55, lng: 34.95 };

/** Three on one day in one place, two on two later days in another, and one that says nothing about itself. */
const PHOTOS = [
  { file: 'galilee-1.jpg', color: '#7fb07a', taken: '2026:05:08 10:00:00', at: GALILEE },
  { file: 'galilee-2.jpg', color: '#5f9a6b', taken: '2026:05:08 11:10:00', at: { lat: 32.805, lng: 35.503 } },
  { file: 'galilee-3.jpg', color: '#a7c88a', taken: '2026:05:08 12:30:00', at: { lat: 32.798, lng: 35.498 } },
  { file: 'eilat-1.jpg', color: '#4b8fc4', taken: '2026:05:20 16:00:00', at: EILAT },
  { file: 'eilat-2.jpg', color: '#e0a76a', taken: '2026:05:21 10:00:00', at: { lat: 29.552, lng: 34.953 } },
  { file: 'no-details.jpg', color: '#b9a7c9' },
];

/** EXIF keeps a coordinate as degrees, minutes and seconds, each a fraction. */
const exifAngle = (value) => {
  const degrees = Math.floor(value);
  const minutes = Math.floor((value - degrees) * 60);
  const seconds = Math.round(((value - degrees) * 60 - minutes) * 6000);
  return `${degrees}/1 ${minutes}/1 ${seconds}/100`;
};

for (const { file, color, taken, at } of PHOTOS) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="1200" height="900" fill="${color}"/>
    <circle cx="900" cy="240" r="110" fill="#fff6d8"/><path d="M0 900 L420 430 L760 900 Z" fill="#00000030"/></svg>`;
  let photo = sharp(Buffer.from(svg)).jpeg({ quality: 70 });
  if (taken) {
    photo = photo.withExif({
      IFD2: { DateTimeOriginal: taken, OffsetTimeOriginal: '+03:00' },
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: exifAngle(at.lat),
        GPSLongitudeRef: 'E',
        GPSLongitude: exifAngle(at.lng),
      },
    });
  }
  const { size } = await photo.toFile(fileURLToPath(new URL(`photos/${file}`, import.meta.url)));
  console.log(`✓ ${file} ${Math.round(size / 1024)} kB`);
}
