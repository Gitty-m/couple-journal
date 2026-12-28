import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Op, UniqueConstraintError } from 'sequelize';
import { config } from '../config/index.js';
import { Memory, MemoryMedia, Photo, sequelize, User } from '../models/index.js';
import { PHOTO_ORDER } from '../models/Photo.js';
import { AppError } from '../utils/AppError.js';
import { MAX_MEMORY_PHOTOS } from '../validators/memory.validator.js';
import { geocodingService } from './geocoding.service.js';
import { imageService } from './image.service.js';
import { photoStorage } from './photoStorage.service.js';
import { spaceService } from './space.service.js';
import { assertWriter, EARLY_PURGE_REFUSED } from './spaceScopedCrud.service.js';

/** Staged photos (uploaded, not saved into a memory yet) wait as long as the draft they may belong to (memoryDrafts). */
const STAGED_PHOTO_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** A photo taken out of a memory waits in the trash as long as a deleted memory does. */
const TRASH_DAYS = 30;
const trashCutoff = () => new Date(Date.now() - TRASH_DAYS * DAY_MS);

/** An upload that isn't in a memory yet, and isn't one taken out of a memory either (those wait in the trash). */
const STAGED = Object.freeze({ purpose: 'memory', memoryId: null, removedAt: null });

/** A photo of this space that waits in the trash. */
async function findRemoved(space, id, transaction) {
  const where = { id, spaceId: space.id, removedAt: { [Op.gt]: trashCutoff() } };
  const photo = await Photo.findOne({ where, transaction });
  if (!photo) throw AppError.notFound('התמונה לא נמצאה בסל המחזור');
  return photo;
}

async function findInSpace(space, id) {
  const photo = await Photo.findOne({ where: { id, spaceId: space.id } });
  if (!photo) throw AppError.notFound('התמונה לא נמצאה');
  return photo;
}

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

  /**
   * Makes these the memory's photos, in this order. Each is already in it, or waiting (staged) since `userId` uploaded
   * it to one of their spaces. Photos of the memory that aren't listed go to the trash, with their files. Returns the
   * ids of files the caller should delete (`removeFiles`) once the transaction is saved: none, since the trash.
   */
  async setForMemory(memory, photoIds, userId, transaction) {
    const current = await Photo.findAll({ where: { memoryId: memory.id }, transaction });
    const added = photoIds.filter((id) => !current.some((photo) => photo.id === id));
    if (added.length > 0) {
      if (photoIds.length > MAX_MEMORY_PHOTOS)
        throw AppError.badRequest(`אפשר לצרף לחוויה עד ${MAX_MEMORY_PHOTOS} תמונות`);
      const waiting = await Photo.count({
        where: {
          id: { [Op.in]: added },
          ...STAGED,
          createdBy: userId,
          spaceId: { [Op.in]: await spaceService.activeIdsOf(userId, { transaction }) },
        },
        transaction,
      });
      if (waiting !== added.length) throw AppError.badRequest('חלק מהתמונות כבר לא זמינות, נסו לצרף אותן שוב');
    }

    // Those taken out wait in the trash, whoever took them out and whoever uploaded them.
    const removed = current.filter((photo) => !photoIds.includes(photo.id)).map((photo) => photo.id);
    await Photo.update(
      { memoryId: null, position: null, removedFromMemoryId: memory.id, removedAt: new Date(), removedBy: userId },
      { where: { id: { [Op.in]: removed } }, transaction },
    );
    for (const [position, id] of photoIds.entries()) {
      await Photo.update({ memoryId: memory.id, spaceId: memory.spaceId, position }, { where: { id }, transaction });
    }
    return [];
  },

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

  /** Deletes every photo of a memory, and those taken out of it that wait in the trash (when it is deleted for good). */
  async removeForMemory(memoryId) {
    const where = { [Op.or]: [{ memoryId }, { removedFromMemoryId: memoryId }] };
    await destroyAll(await Photo.findAll({ where, attributes: ['id'] }));
  },

  /** Photos taken out of memories in these spaces (`where`: the journal's own, as for memories), last first. */
  async listRemoved(where) {
    const photos = await Photo.findAll({
      where: { ...where, removedAt: { [Op.gt]: trashCutoff() } },
      attributes: ['id', 'spaceId', 'createdBy', 'width', 'height', 'removedFromMemoryId', 'removedAt'],
      include: [{ model: User, as: 'remover', attributes: ['name'] }],
      order: [['removedAt', 'DESC']],
    });
    const memories = await Memory.findAll({
      where: { id: { [Op.in]: photos.map((photo) => photo.removedFromMemoryId) } },
      attributes: ['id', 'title'],
      paranoid: false,
    });
    const titles = new Map(memories.map((memory) => [memory.id, memory.title]));
    return photos.map((photo) => ({
      id: photo.id,
      spaceId: photo.spaceId,
      createdBy: photo.createdBy,
      width: photo.width,
      height: photo.height,
      memoryId: photo.removedFromMemoryId,
      memoryTitle: titles.get(photo.removedFromMemoryId) ?? '',
      deletedByName: photo.remover?.name ?? null,
      daysLeft: Math.ceil((photo.removedAt - trashCutoff()) / DAY_MS),
    }));
  },

  /** Puts a photo from the trash back at the end of its memory, which counts as an edit of the memory. */
  async restore(space, id, userId) {
    await sequelize.transaction(async (transaction) => {
      const photo = await findRemoved(space, id, transaction);
      // Also one that was shared since, by whoever kept this in their own trash
      const journals = await spaceService.activeIdsOf(userId, { transaction });
      const memory = await Memory.findOne({
        where: { id: photo.removedFromMemoryId, spaceId: { [Op.in]: journals } },
        transaction,
      });
      if (!memory)
        throw AppError.conflict('החוויה של התמונה בסל המחזור. משחזרים קודם אותה', { code: 'memory_in_trash' });
      const count = await Photo.count({ where: { memoryId: memory.id }, transaction });
      if (count >= MAX_MEMORY_PHOTOS)
        throw AppError.conflict(`בחוויה כבר יש ${MAX_MEMORY_PHOTOS} תמונות`, { code: 'memory_full' });
      await photo.update(
        {
          memoryId: memory.id,
          spaceId: memory.spaceId,
          position: count,
          removedFromMemoryId: null,
          removedAt: null,
          removedBy: null,
        },
        { transaction },
      );
      await memory.increment('revision', { transaction });
    });
  },

  /** Deletes a photo in the trash for good, with its files: early, only whoever uploaded it. */
  async purge(space, id, userId) {
    const photo = await findRemoved(space, id);
    assertWriter(photo, userId, EARLY_PURGE_REFUSED);
    await destroyAll([photo]);
  },

  /** Deletes for good the photos that have waited in the trash 30 days. */
  async purgeExpired() {
    const where = { removedAt: { [Op.lte]: trashCutoff() } };
    await destroyAll(await Photo.findAll({ where, attributes: ['id'] }));
  },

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
