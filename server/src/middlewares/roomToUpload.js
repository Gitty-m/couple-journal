import os from 'node:os';
import { assertDiskRoom } from '../services/photo.service.js';
import { AppError } from '../utils/AppError.js';

/**
 * Before a large file is received: a request says how big it is, and it waits in the system's temporary folder, which is
 * often on the disk of the database. One at a time for each user, or several together would fill it.
 */
export function roomToUpload() {
  const receiving = new Set();
  return async (req, res, next) => {
    if (receiving.has(req.user.id)) throw AppError.conflict('קובץ אחר עוד בדרך. אפשר לחכות שיסתיים');
    receiving.add(req.user.id);
    res.on('close', () => receiving.delete(req.user.id));
    await assertDiskRoom(Number(req.get('content-length')) || 0, os.tmpdir());
    next();
  };
}
