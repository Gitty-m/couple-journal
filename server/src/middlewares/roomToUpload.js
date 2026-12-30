import os from 'node:os';
import { assertDiskRoom } from '../services/storageRoom.service.js';
import { AppError } from '../utils/AppError.js';

/** The bytes of every file on its way now, whoever sends it: each asks for room beside the others. */
let onTheWay = 0;

/**
 * Before a large file is received: a request says how big it is, and it waits in the system's temporary folder, which is
 * often on the disk of the database. `atOnce` for each user, or several together would fill it.
 */
export function roomToUpload({ atOnce = 1 } = {}) {
  const receiving = new Map(); // user id → how many
  return async (req, res, next) => {
    const { id } = req.user;
    const count = receiving.get(id) ?? 0;
    if (count >= atOnce) throw AppError.conflict('קובץ אחר עוד בדרך. אפשר לחכות שיסתיים');
    const size = Number(req.get('content-length')) || 0;
    receiving.set(id, count + 1);
    onTheWay += size;
    res.on('close', () => {
      onTheWay -= size;
      const left = receiving.get(id) - 1;
      if (left) receiving.set(id, left);
      else receiving.delete(id);
    });
    await assertDiskRoom(onTheWay, os.tmpdir());
    next();
  };
}
