import { randomUUID } from 'node:crypto';
import { Op } from 'sequelize';
import { Photo } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { imageService } from './image.service.js';
import { photoStorage } from './photoStorage.service.js';

/** Staged photos (uploaded but never saved into a memory) are deleted after a day. */
const STAGED_PHOTO_TTL_MS = 24 * 60 * 60 * 1000;

async function findInSpace(space, id) {
  const photo = await Photo.findOne({ where: { id, spaceId: space.id } });
  if (!photo) throw AppError.notFound('התמונה לא נמצאה');
  return photo;
}

/** Deletes photo rows and their files. */
async function destroyAll(photos) {
  if (photos.length === 0) return;
  const ids = photos.map((p) => p.id);
  await Photo.destroy({ where: { id: { [Op.in]: ids } } });
  await photoStorage.removeAll(ids);
}

export const photoService = {
  /**
   * Stores an uploaded image in the space, cleaned (imageService). `meta` says when and where it was taken.
   * A memory photo starts staged (no memory yet); `storyId` attaches a story's image.
   */
  async create(space, userId, image, meta = {}, { purpose = 'memory', storyId = null } = {}) {
    if (!image) throw AppError.badRequest('לא התקבלה תמונה');
    const { full, thumb, width, height } = await imageService.process(image);

    const id = randomUUID();
    await photoStorage.save(id, { full, thumb });
    try {
      return await Photo.create({ ...meta, width, height, id, spaceId: space.id, createdBy: userId, purpose, storyId });
    } catch (err) {
      await photoStorage.removeAll([id]);
      throw err;
    }
  },

  /** Absolute path of a photo's file, after checking it lives in the space. */
  async filePath(space, id, size) {
    const photo = await findInSpace(space, id);
    return photoStorage.pathFor(photo.id, size);
  },

  async remove(space, id) {
    await destroyAll([await findInSpace(space, id)]);
  },

  /** Deletes photos by id (e.g. a replaced avatar). */
  async removeByIds(ids) {
    await destroyAll(await Photo.findAll({ where: { id: { [Op.in]: ids } }, attributes: ['id'] }));
  },

  /** Deletes every photo attached to a memory (used when the memory is deleted). */
  async removeForMemory(memoryId) {
    await destroyAll(await Photo.findAll({ where: { memoryId }, attributes: ['id'] }));
  },

  /** Deletes the images of these stories (used when stories are deleted or expire). */
  async removeForStories(storyIds) {
    if (storyIds.length === 0) return;
    await destroyAll(await Photo.findAll({ where: { storyId: { [Op.in]: storyIds } }, attributes: ['id'] }));
  },

  /** Staged photos in the space with these ids, e.g. the ones an import is about to use. */
  findStaged(space, ids, { transaction } = {}) {
    return Photo.findAll({
      where: { id: { [Op.in]: ids }, spaceId: space.id, purpose: 'memory', memoryId: null },
      order: [['takenAt', 'ASC']],
      transaction,
    });
  },

  async removeStaged(space, ids) {
    await destroyAll(await this.findStaged(space, ids));
  },

  /** Cleans up uploads from imports that were never finished. */
  async removeAbandoned() {
    const photos = await Photo.findAll({
      where: {
        purpose: 'memory',
        memoryId: null,
        createdAt: { [Op.lt]: new Date(Date.now() - STAGED_PHOTO_TTL_MS) },
      },
      attributes: ['id'],
    });
    await destroyAll(photos);
  },

  /**
   * Goes over the photos stored before the server cleaned every upload, and (with `write`) stores each one that isn't
   * clean again. No photo is ever removed: one that can't be read stays as it is, and is listed in `failed`.
   */
  async cleanStored({ write = false } = {}) {
    const result = { cleaned: 0, unchanged: 0, failed: [] };
    for (const photo of await Photo.findAll({ attributes: ['id'] })) {
      try {
        const [full, thumb] = await Promise.all(['full', 'thumb'].map((size) => photoStorage.read(photo.id, size)));
        if (await imageService.isClean({ full, thumb })) {
          result.unchanged += 1;
          continue;
        }
        const image = await imageService.process(full);
        if (write) {
          await photoStorage.save(photo.id, image);
          await photo.update({ width: image.width, height: image.height });
        }
        result.cleaned += 1;
      } catch {
        result.failed.push(photo.id);
      }
    }
    return result;
  },

  /** The first photo of each memory (by when it was taken), as a Map memoryId → photo id. */
  async coversFor(memoryIds) {
    if (memoryIds.length === 0) return new Map();
    const photos = await Photo.findAll({
      where: { memoryId: { [Op.in]: memoryIds } },
      attributes: ['id', 'memoryId'],
      order: [['takenAt', 'ASC'], ['createdAt', 'ASC']],
    });
    const covers = new Map();
    for (const photo of photos) if (!covers.has(photo.memoryId)) covers.set(photo.memoryId, photo.id);
    return covers;
  },
};
