import { randomUUID } from 'node:crypto';
import { Op, UniqueConstraintError } from 'sequelize';
import { MemoryMedia, Photo, sequelize } from '../models/index.js';
import { PHOTO_ORDER } from '../models/Photo.js';
import { AppError } from '../utils/AppError.js';
import { MAX_MEMORY_PHOTOS } from '../validators/memory.validator.js';
import { geocodingService } from './geocoding.service.js';
import { imageService } from './image.service.js';
import { memoryAttachments } from './memoryAttachments.js';
import { photoStorage } from './photoStorage.service.js';
import { assertDiskRoom, assertQuota } from './storageRoom.service.js';

/** Staged photos (uploaded, not saved into a memory yet) wait as long as the draft they may belong to (memoryDrafts). */
const STAGED_PHOTO_TTL_MS = 30 * 24 * 60 * 60 * 1000;
// A photo taken out of a memory waits in the trash as long as a deleted memory does (trashWindow.js)

/** An upload that isn't in a memory yet, and isn't one taken out of a memory either (those wait in the trash). */
const STAGED = Object.freeze({ purpose: 'memory', memoryId: null, removedAt: null });

async function findInSpace(space, id) {
  const photo = await Photo.findOne({ where: { id, spaceId: space.id } });
  if (!photo) throw AppError.notFound('התמונה לא נמצאה');
  return photo;
}

/** Adds the photo's row, unless its space has no room left for it. In a transaction, so uploads at once can't all fit. */
async function createWithinQuota(data) {
  await assertDiskRoom(data.bytes);
  return sequelize.transaction(async (transaction) => {
    await assertQuota(data.spaceId, data.bytes, transaction);
    return Photo.create(data, { transaction });
  });
}

/** The photo this user already sent with this key, if its answer was lost on the way back. */
const findSent = (space, userId, uploadKey) =>
  uploadKey ? Photo.findOne({ where: { spaceId: space.id, createdBy: userId, uploadKey } }) : null;

/** Deletes photo rows and their files. */
async function destroyAll(photos) {
  if (photos.length === 0) return;
  const ids = photos.map((p) => p.id);
  await Photo.destroy({ where: { id: { [Op.in]: ids } } });
  await photoStorage.removeAll(ids);
}

/** Checks one stored photo, and (with `write`) stores it clean and fills in the room it takes. */
async function cleanOne(photo, write) {
  const wasMeasured = photo.bytes !== null;
  const [full, thumb] = await Promise.all(['full', 'thumb'].map((size) => photoStorage.read(photo.id, size)));
  if (await imageService.isClean({ full, thumb })) {
    if (write && !wasMeasured) await photo.update({ bytes: full.length + thumb.length });
    return { wasClean: true, wasMeasured };
  }
  const image = await imageService.process(full);
  if (write) {
    await photoStorage.save(photo.id, image);
    await photo.update({ width: image.width, height: image.height, bytes: image.full.length + image.thumb.length });
  }
  return { wasClean: false, wasMeasured };
}

/** Where it was taken: both numbers, or neither. 0,0 is in the ocean, and is what cameras with no signal write. */
const whereOf = ({ latitude, longitude }) =>
  latitude == null || longitude == null || (latitude === 0 && longitude === 0)
    ? { latitude: null, longitude: null }
    : { latitude, longitude };

const attachments = memoryAttachments({
  Model: Photo,
  staged: STAGED,
  destroyAll,
  max: MAX_MEMORY_PHOTOS,
  limitOnlyWhenAdding: true,
  fields: ['width', 'height'],
  words: {
    someGone: 'חלק מהתמונות כבר לא זמינות, נסו לצרף אותן שוב',
    tooMany: `אפשר לצרף לחוויה עד ${MAX_MEMORY_PHOTOS} תמונות`,
    notInTrash: 'התמונה לא נמצאה בסל המחזור',
    memoryInTrash: 'החוויה של התמונה בסל המחזור. משחזרים קודם אותה',
    full: `בחוויה כבר יש ${MAX_MEMORY_PHOTOS} תמונות`,
  },
});

export const photoService = {
  /**
   * Stores an uploaded image in the space, cleaned (imageService). `meta` says when and where it was taken.
   * A memory photo starts staged (no memory yet); `storyId` attaches a story's image. Sent again with the same
   * `meta.uploadKey`, it is the same photo: nothing is stored twice.
   */
  async create(space, userId, image, meta = {}, { purpose = 'memory', storyId = null } = {}) {
    if (!image) throw AppError.badRequest('לא התקבלה תמונה');
    const sent = await findSent(space, userId, meta.uploadKey);
    if (sent) return sent;
    const { full, thumb, width, height } = await imageService.process(image);

    const id = randomUUID();
    await photoStorage.save(id, { full, thumb });
    try {
      const bytes = full.length + thumb.length;
      return await createWithinQuota({
        ...meta,
        ...whereOf(meta),
        width,
        height,
        bytes,
        id,
        spaceId: space.id,
        createdBy: userId,
        purpose,
        storyId,
      });
    } catch (err) {
      await photoStorage.removeAll([id]);
      // Both copies came at once, and the other one was first
      const first = err instanceof UniqueConstraintError && (await findSent(space, userId, meta.uploadKey));
      if (first) return first;
      throw err;
    }
  },

  /** Absolute path of a photo's file, after checking it lives in the space. */
  async filePath(space, id, size) {
    const photo = await findInSpace(space, id);
    return photoStorage.pathFor(photo.id, size);
  },

  /** A short name for where the photo was taken, or null when it isn't known. */
  async placeName(space, id) {
    const { latitude, longitude } = await findInSpace(space, id);
    return geocodingService.placeName(latitude, longitude);
  },

  /** The memory's photos, in this order (memoryAttachments.setForMemory). */
  setForMemory: attachments.setForMemory,

  /** Deletes the files of photos whose rows are gone. */
  removeFiles(ids) {
    return photoStorage.removeAll(ids);
  },

  /** Deletes an upload of `userId` that isn't in a memory yet. A photo in a memory goes only through the memory's edit. */
  async remove(space, userId, id) {
    const photo = await Photo.findOne({
      where: { id, spaceId: space.id, createdBy: userId, ...STAGED },
    });
    if (!photo) throw AppError.notFound('התמונה לא נמצאה');
    await destroyAll([photo]);
  },

  /** Deletes photos by id (e.g. a replaced avatar). */
  async removeByIds(ids) {
    await destroyAll(await Photo.findAll({ where: { id: { [Op.in]: ids } }, attributes: ['id'] }));
  },

  /**
   * Refuses when a memory holds photos (or has some of its own waiting in the trash) that someone else uploaded: they
   * would leave with it, before their 30 days.
   */
  async assertOnlyOwnPhotos(memoryId, userId, message) {
    const where = { [Op.or]: [{ memoryId }, { removedFromMemoryId: memoryId }], createdBy: { [Op.ne]: userId } };
    const recordings = { ...where }; // its voice recordings and videos too, in it or in the trash
    if ((await Photo.count({ where })) + (await MemoryMedia.count({ where: recordings })) > 0)
      throw AppError.forbidden(message);
  },

  // In a memory and in the trash, as recordings are (memoryAttachments.js)
  removeForMemory: attachments.removeForMemory,
  listRemoved: attachments.listRemoved,
  restore: attachments.restore,
  purge: attachments.purge,
  purgeExpired: attachments.purgeExpired,

  /** Deletes the images of these stories (used when stories are deleted or expire). */
  async removeForStories(storyIds) {
    if (storyIds.length === 0) return;
    await destroyAll(await Photo.findAll({ where: { storyId: { [Op.in]: storyIds } }, attributes: ['id'] }));
  },

  /** `userId`'s staged photos in the space with these ids, e.g. the ones their import is about to use. */
  findStaged(space, userId, ids, { transaction } = {}) {
    return Photo.findAll({
      where: { id: { [Op.in]: ids }, spaceId: space.id, createdBy: userId, ...STAGED },
      order: [['takenAt', 'ASC']],
      transaction,
    });
  },

  /** Of these, the ones `userId` uploaded and didn't save into a memory yet, to go on from where they stopped. */
  findWaiting(space, userId, ids) {
    return Photo.findAll({
      where: { id: { [Op.in]: ids }, spaceId: space.id, createdBy: userId, ...STAGED },
      attributes: ['id', 'spaceId', 'width', 'height', 'takenAt', 'takenOn', 'latitude', 'longitude'],
    });
  },

  async removeStaged(space, userId, ids) {
    await destroyAll(await this.findStaged(space, userId, ids));
  },

  /** Cleans up uploads from imports that were never finished. */
  async removeAbandoned() {
    const photos = await Photo.findAll({
      where: { ...STAGED, createdAt: { [Op.lt]: new Date(Date.now() - STAGED_PHOTO_TTL_MS) } },
      attributes: ['id'],
    });
    await destroyAll(photos);
  },

  /**
   * Goes over the photos stored before the server cleaned every upload, and (with `write`) stores each one that isn't
   * clean again. No photo is ever removed: one that can't be read stays as it is, and is listed in `failed`.
   * It also fills in how much room each takes, for those stored before the quota (`unmeasured`).
   */
  async cleanStored({ write = false } = {}) {
    const result = { cleaned: 0, unchanged: 0, unmeasured: 0, failed: [] };
    for (const photo of await Photo.findAll({ attributes: ['id', 'bytes'] })) {
      try {
        const { wasClean, wasMeasured } = await cleanOne(photo, write);
        result[wasClean ? 'unchanged' : 'cleaned'] += 1;
        if (wasClean && !wasMeasured) result.unmeasured += 1;
      } catch {
        result.failed.push(photo.id);
      }
    }
    return result;
  },

  /** The cover (first photo) of each memory, as a Map memoryId → photo id. */
  async coversFor(memoryIds) {
    if (memoryIds.length === 0) return new Map();
    const photos = await Photo.findAll({
      where: { memoryId: { [Op.in]: memoryIds } },
      attributes: ['id', 'memoryId'],
      order: PHOTO_ORDER,
    });
    const covers = new Map();
    for (const photo of photos) if (!covers.has(photo.memoryId)) covers.set(photo.memoryId, photo.id);
    return covers;
  },
};
