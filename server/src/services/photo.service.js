import { randomUUID } from 'node:crypto';
import { Op } from 'sequelize';
import { Photo } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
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
  /** Stores a photo (JPEG buffers of the image and its preview) as staged, with no memory yet, in the space. */
  async create(space, userId, { full, thumb }, meta) {
    if (!full || !thumb) throw AppError.badRequest('לא התקבלה תמונה');

    const id = randomUUID();
    await photoStorage.save(id, { full, thumb });
    try {
      return await Photo.create({ ...meta, id, spaceId: space.id, createdBy: userId });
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

  /** Deletes every photo attached to a memory (used when the memory is deleted). */
  async removeForMemory(memoryId) {
    await destroyAll(await Photo.findAll({ where: { memoryId }, attributes: ['id'] }));
  },

  /** Staged photos in the space with these ids, e.g. the ones an import is about to use. */
  findStaged(space, ids, { transaction } = {}) {
    return Photo.findAll({
      where: { id: { [Op.in]: ids }, spaceId: space.id, memoryId: null },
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
      where: { memoryId: null, createdAt: { [Op.lt]: new Date(Date.now() - STAGED_PHOTO_TTL_MS) } },
      attributes: ['id'],
    });
    await destroyAll(photos);
  },
};
