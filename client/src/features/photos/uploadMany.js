import { photosApi } from '../../api/photos.api.js';
import { newUuid } from '../../utils/uuid.js';
import { preparePhoto } from './preparePhoto.js';
import { stopsUploads } from './uploadErrors.js';

/** Photos prepared and uploaded at the same time. */
const CONCURRENCY = 3;
/** A connection often drops for a moment: each photo gets another chance before the import stops to ask. */
const SECOND_TRY_MS = 1500;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const keys = new WeakMap(); // file → its upload key, the same one however many times it's sent

async function upload(spaceId, file) {
  const prepared = await preparePhoto(file).catch(() => null);
  if (!prepared) return null;
  if (!keys.has(file)) keys.set(file, newUuid());
  const photo = { ...prepared, uploadKey: keys.get(file) };
  try {
    return await photosApi.upload(spaceId, photo);
  } catch (error) {
    if (error.status !== 0) throw error;
    await wait(SECOND_TRY_MS);
    return photosApi.upload(spaceId, photo);
  }
}

/**
 * Uploads many files of an import. Calls `onStored(file, id)` for each one the server has, and `onUnopened(file)` for each
 * the browser can't open. Stops at the first reason that holds for the rest too: no connection, or no room.
 * Resolves to { missing, error }: the files that weren't stored, and why (null when all were).
 */
export async function uploadMany(files, { spaceId, isCurrent, onStored, onUnopened }) {
  const waiting = [...files];
  const missing = [];
  let error = null;
  let stopped = false;
  const worker = async () => {
    while (waiting.length > 0 && !stopped && isCurrent()) {
      const file = waiting.shift();
      try {
        const photo = await upload(spaceId, file);
        if (photo) onStored(file, photo.id);
        else onUnopened(file);
      } catch (err) {
        missing.push(file);
        error = err;
        stopped ||= err.status === 0 || stopsUploads(err);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker));
  return { missing: [...missing, ...waiting], error };
}
