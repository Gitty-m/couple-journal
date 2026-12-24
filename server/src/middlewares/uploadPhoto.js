import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const parse = multer({
  storage: multer.memoryStorage(),
  // A photo and a few short fields (a memory id, a date): nothing more is read.
  limits: { fileSize: MAX_FILE_BYTES, files: 2, fields: 20, parts: 24, fieldSize: 64 * 1024 },
  fileFilter(_req, file, cb) {
    if (file.fieldname === 'thumb') return cb(null, false); // skipped, not read into memory
    if (TYPES.includes(file.mimetype)) return cb(null, true);
    cb(AppError.badRequest('אפשר להעלות רק תמונות JPEG, PNG או WebP'));
  },
}).fields([
  { name: 'photo', maxCount: 1 },
  { name: 'thumb', maxCount: 1 }, // an older page, still open, sends a preview too: skipped
]);

/**
 * Parses a multipart photo upload: the image in "photo" goes to `req.image` (a buffer, or undefined), and the other
 * fields to the body. The browser already made it small, so it stays in memory until it's stored. The type is only
 * what the sender claims: imageService finds out what the file really is.
 */
export const uploadPhoto = [
  parse,
  (req, _res, next) => {
    req.image = req.files?.photo?.[0]?.buffer;
    next();
  },
];
