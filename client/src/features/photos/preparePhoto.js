import exifr from 'exifr/dist/lite.esm.mjs';
import { toIsoDate } from '../../utils/dates.js';

/** Longest side, in pixels, of the stored image and of its preview. */
const FULL_SIZE = 1920;
const THUMB_SIZE = 480;
const JPEG_QUALITY = 0.85;

const EXIF_OPTIONS = { tiff: true, exif: true, gps: true, ifd1: false, interop: false, xmp: false, icc: false, iptc: false };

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

function scaledJpeg(bitmap, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode failed'))), 'image/jpeg', JPEG_QUALITY),
  );
}

/**
 * Reads a photo the user picked and makes it ready to upload: a resized JPEG, a small preview and its metadata.
 * Resizing in the browser keeps uploads small, and the new JPEGs carry no EXIF (the metadata goes separately).
 * Throws when the browser can't open the image (e.g. HEIC outside Safari).
 */
export async function preparePhoto(file) {
  const [meta, bitmap] = await Promise.all([readMetadata(file), createImageBitmap(file, { imageOrientation: 'from-image' })]);
  try {
    const [photo, thumb] = await Promise.all([scaledJpeg(bitmap, FULL_SIZE), scaledJpeg(bitmap, THUMB_SIZE)]);
    return { photo, thumb, meta: { ...meta, width: bitmap.width, height: bitmap.height } };
  } finally {
    bitmap.close();
  }
}
