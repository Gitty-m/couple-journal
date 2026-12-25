import fs from 'node:fs/promises';
import os from 'node:os';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';
import { MAX_MEDIA_BYTES } from '../services/media.service.js';

const parse = multer({
  storage: multer.diskStorage({ destination: os.tmpdir() }), // random names, never the sender's
  // The file and its kind: nothing more is read. Each kind's own limit is checked after (mediaService).
  limits: { fileSize: MAX_MEDIA_BYTES.video, files: 1, fields: 2, parts: 3, fieldSize: 64 },
}).single('file');

/** One recording or video, on the disk while the request runs: `req.media` is { file, size }. It's deleted afterwards. */
export const uploadMedia = [
  parse,
  (req, res, next) => {
    if (!req.file) throw AppError.badRequest('לא התקבל קובץ');
    req.media = { file: req.file.path, size: req.file.size };
    res.on('close', () => fs.rm(req.file.path, { force: true }).catch(() => {}));
    next();
  },
];
