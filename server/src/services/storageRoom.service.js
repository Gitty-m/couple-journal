import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config/index.js';
import { MemoryMedia, Photo } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

// The room for uploads: each journal's own (photos, recordings and videos together), and the computer's disk they all
// share. Callers check before they store; the quota inside the transaction that adds the row.

/**
 * Every journal has its own room (quotaBytes), and all of them share the computer's disk: an upload that would leave
 * less than minFreeBytes there is refused, whoever sends it, so many people's photos can't fill the disk the database
 * and its backups need. The message says nothing about that computer.
 */
export async function assertDiskRoom(bytes, dir = path.resolve(config.uploads.dir)) {
  await fs.mkdir(dir, { recursive: true });
  const { bavail, bsize } = await fs.statfs(dir);
  if (bavail * bsize - bytes < config.uploads.minFreeBytes) {
    throw new AppError(507, 'אין כרגע מקום לדברים חדשים ביומן. כדאי לנסות שוב מאוחר יותר', { code: 'disk_full' });
  }
}

/** Refuses `bytes` more in the space when its photos, recordings and videos already take its room (quotaBytes). */
export async function assertQuota(spaceId, bytes, transaction) {
  const where = { where: { spaceId }, transaction };
  const used = ((await Photo.sum('bytes', where)) ?? 0) + ((await MemoryMedia.sum('bytes', where)) ?? 0);
  if (used + bytes > config.uploads.quotaBytes) {
    throw new AppError(413, 'נגמר המקום לתמונות ביומן הזה', { code: 'quota_exceeded' });
  }
}
