import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

/**
 * Parses a multipart photo upload: the image in "photo", a small preview in "thumb", metadata in the other fields.
 * The client already resized both to JPEG, so they're small enough to keep in memory until the service stores them.
 */
export const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 2 },
  fileFilter(_req, file, cb) {
    if (file.mimetype === 'image/jpeg') return cb(null, true);
    cb(AppError.badRequest('אפשר להעלות רק תמונות JPEG'));
  },
}).fields([
  { name: 'photo', maxCount: 1 },
  { name: 'thumb', maxCount: 1 },
]);
