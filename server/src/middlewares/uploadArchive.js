import fs from 'node:fs/promises';
import os from 'node:os';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

/** A copy of a big journal with its photos; the photos inside are checked one by one (restoreService). */
const MAX_ARCHIVE_BYTES = 4 * 1024 * 1024 * 1024;
const TYPES = ['application/zip', 'application/x-zip-compressed', 'application/octet-stream', ''];

const parse = multer({
  storage: multer.diskStorage({ destination: os.tmpdir() }), // random names, never the sender's
  limits: { fileSize: MAX_ARCHIVE_BYTES, files: 1, fields: 0, parts: 1 },
  fileFilter(_req, file, cb) {
    if (TYPES.includes(file.mimetype)) return cb(null, true);
    cb(AppError.badRequest('אפשר לשחזר רק מקובץ ZIP של עותק היומן'));
  },
}).single('archive');

/** One uploaded zip, on the disk while the request runs: `req.archive` is its path. It's deleted afterwards. */
export const uploadArchive = [
  parse,
  (req, res, next) => {
    if (!req.file) throw AppError.badRequest('לא התקבל קובץ');
    req.archive = req.file.path;
    res.on('close', () => fs.rm(req.file.path, { force: true }).catch(() => {}));
    next();
  },
];
