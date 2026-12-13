import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config/index.js';
import { AppError } from '../utils/AppError.js';
import { createLimiter } from '../utils/concurrency.js';

const ROOT = path.resolve(config.map.cacheDir);
const MAX_ZOOM = 19;
// Tiles rarely change: a kept one serves for a month before it's fetched again (OpenStreetMap asks for a week or more).
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 8000;
// A screen of map is about twenty tiles; the tile servers ask for only a few downloads at a time.
const downloadSlot = createLimiter(4);
const downloading = new Map();

/** A whole number from the path, 0 to max; anything else is null. */
function coordinate(value, max) {
  if (!/^\d{1,7}$/.test(value)) return null;
  const n = Number(value);
  return n <= max ? n : null;
}

const exists = (file) =>
  fs.access(file).then(
    () => true,
    () => false,
  );

async function isFresh(file) {
  try {
    return Date.now() - (await fs.stat(file)).mtimeMs < MAX_AGE_MS;
  } catch {
    return false;
  }
}

async function download(z, x, y, file) {
  const url = config.map.tilesUrl.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  const body = await downloadSlot(async () => {
    const response = await fetch(url, {
      headers: { 'User-Agent': config.map.userAgent },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Tile server ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  });
  await fs.mkdir(path.dirname(file), { recursive: true });
  // Written aside and then renamed, so a tile is never sent half-written.
  const partial = `${file}.${process.pid}.part`;
  await fs.writeFile(partial, body);
  await fs.rename(partial, file);
}

/**
 * The photo map's background tiles. They come from the tile server (OpenStreetMap by default) once, and are then
 * kept on disk in MAP_TILES_DIR, so browsers ask only us. Knows nothing about users; the route requires sign-in.
 */
export const mapTileService = {
  /** The file of tile z/x/y, fetched first when it isn't kept yet or has grown old. */
  async tilePath(zParam, xParam, yParam) {
    const z = coordinate(zParam, MAX_ZOOM);
    const side = z === null ? 0 : 2 ** z;
    const x = coordinate(xParam, side - 1);
    const y = coordinate(yParam, side - 1);
    if (!config.map.enabled || z === null || x === null || y === null) throw AppError.notFound();

    const file = path.join(ROOT, String(z), String(x), `${y}.png`);
    if (await isFresh(file)) return file;

    // Several requests for the same tile share one download.
    const key = `${z}/${x}/${y}`;
    let pending = downloading.get(key);
    if (!pending) {
      pending = download(z, x, y, file).finally(() => downloading.delete(key));
      downloading.set(key, pending);
    }
    try {
      await pending;
    } catch (err) {
      // Offline or refused: an old copy is better than none.
      if (await exists(file)) return file;
      console.warn('Map tile failed:', err.message);
      throw AppError.unavailable('המפה לא זמינה כרגע');
    }
    return file;
  },
};
