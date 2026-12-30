import { assertDiskRoom } from '../services/storageRoom.service.js';

/** Nothing new is written once the disk is down to the room the database and its backups need. Reading, and deleting, go on. */
export async function roomToWrite(req, _res, next) {
  if (req.method === 'POST') await assertDiskRoom(0);
  next();
}
