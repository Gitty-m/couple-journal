import exifr from 'exifr/dist/lite.esm.mjs';
import { toIsoDate } from '../../utils/dates.js';

/** Longest side, in pixels, of the image we send (the server keeps no more than that either). */
const MAX_SIZE = 1920;
const JPEG_QUALITY = 0.85;

const EXIF_OPTIONS = {
  tiff: true,
  exif: true,
  gps: true,
  ifd1: false,
  interop: false,
  xmp: false,
  icc: false,
  iptc: false,
};

/** When and where the photo was taken, from its EXIF. Any part may be missing (screenshots, WhatsApp images). */
async function readMetadata(file) {
  const exif = await exifr.parse(file, EXIF_OPTIONS).catch(() => null);
  // The camera writes local time without a time zone; exifr reads it as local time, which keeps the day right.
  const taken = exif?.DateTimeOriginal ?? exif?.CreateDate ?? null;
  const validDate = taken instanceof Date && !Number.isNaN(taken.getTime());
  return {
    takenAt: validDate ? taken.toISOString() : null,
    takenOn: validDate ? toIsoDate(taken) : null,
    latitude: Number.isFinite(exif?.latitude) ? exif.latitude : null,
    longitude: Number.isFinite(exif?.longitude) ? exif.longitude : null,
  };
}

function scaledJpeg(bitmap) {
  const scale = Math.min(1, MAX_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode failed'))), 'image/jpeg', JPEG_QUALITY),
  );
}

/**
 * Reads a photo the user picked and makes it ready to upload: a resized JPEG, and when and where it was taken.
 * Resizing in the browser keeps uploads small. The server makes the preview, and cleans the image again itself.
 * Throws when the browser can't open the image (e.g. HEIC outside Safari).
 */
export async function preparePhoto(file) {
  const [meta, bitmap] = await Promise.all([
    readMetadata(file),
    createImageBitmap(file, { imageOrientation: 'from-image' }),
  ]);
  try {
    return { photo: await scaledJpeg(bitmap), meta };
  } finally {
    bitmap.close();
  }
}
