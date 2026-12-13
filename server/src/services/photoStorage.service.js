import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config/index.js';

const ROOT = path.resolve(config.uploads.dir);

/** Each photo is stored as two JPEGs named by its id: the image itself and a small preview. */
export const PHOTO_SIZES = Object.freeze({ full: '', thumb: '.thumb' });

/** A file that is still being written. */
export const PARTIAL_FILE = '.part';

/** Writes next to the file and then swaps, so a stop in the middle never leaves half a photo in its place. */
async function write(file, data) {
  await fs.writeFile(file + PARTIAL_FILE, data);
  await fs.rename(file + PARTIAL_FILE, file);
}

const fileName = (photoId, size) => `${photoId}${PHOTO_SIZES[size]}.jpg`;

/** Files on disk for photos. Knows nothing about spaces; callers check access first. */
export const photoStorage = {
  pathFor(photoId, size = 'full') {
    return path.join(ROOT, fileName(photoId, size));
  },

  async save(photoId, { full, thumb }) {
    await fs.mkdir(ROOT, { recursive: true });
    await Promise.all([
      write(this.pathFor(photoId, 'full'), full),
      write(this.pathFor(photoId, 'thumb'), thumb),
    ]);
  },

  read(photoId, size) {
    return fs.readFile(this.pathFor(photoId, size));
  },

  /** Deletes the files of these photos. Missing files are fine (already gone). */
  async removeAll(photoIds) {
    const paths = photoIds.flatMap((id) => Object.keys(PHOTO_SIZES).map((size) => this.pathFor(id, size)));
    await Promise.all(paths.map((p) => fs.rm(p, { force: true })));
  },
};
