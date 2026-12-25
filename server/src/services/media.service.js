import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { Op } from 'sequelize';
import { MemoryMedia, sequelize } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { mediaType } from '../utils/mediaType.js';
import { assertDiskRoom, assertQuota } from './photo.service.js';
import { photoStorage } from './photoStorage.service.js';
import { spaceService } from './space.service.js';

/** A memory holds this many recordings and videos at most. */
export const MAX_MEMORY_MEDIA = 10;
/** The largest file of each kind: a voice note of several minutes, a short video from a phone. */
export const MAX_MEDIA_BYTES = Object.freeze({ audio: 20 * 1024 * 1024, video: 100 * 1024 * 1024 });
const STAGED_MEDIA_TTL_MS = 24 * 60 * 60 * 1000;
const STAGED = Object.freeze({ memoryId: null });
const NOT_MEDIA = {
  audio: 'אפשר להוסיף רק הקלטה קולית (M4A, MP3, WebM, OGG או WAV)',
  video: 'אפשר להוסיף רק סרטון MP4, MOV או WebM',
};

/** The file's first bytes, which tell what it really is. */
async function headOf(file) {
  const handle = await fs.open(file);
  try {
    const head = Buffer.alloc(16);
    await handle.read(head, 0, 16, 0);
    return head;
  } finally {
    await handle.close();
  }
}

async function destroyAll(rows) {
  if (rows.length === 0) return;
  const ids = rows.map((row) => row.id);
  await MemoryMedia.destroy({ where: { id: { [Op.in]: ids } } });
  await photoStorage.removeMedia(ids);
}

/**
 * Voice recordings and videos of memories. Each file is kept as it came (nothing re-encodes it here), after its first
 * bytes show it really is one; it is served with that type only, to the journal's members only, and takes room from
 * the journal like photos do. Uploaded first ("staged"), then saved into a memory (setForMemory).
 */
export const mediaService = {
  /** Stores the uploaded file at `file` (`size` bytes) as `kind` ('audio' or 'video'). Returns the staged row. */
  async create(space, userId, { file, size, kind }) {
    if (!MAX_MEDIA_BYTES[kind]) throw AppError.badRequest('נא לבחור הקלטה או סרטון');
    if (size > MAX_MEDIA_BYTES[kind])
      throw AppError.badRequest(`הקובץ גדול מדי: עד ${MAX_MEDIA_BYTES[kind] / 1024 / 1024}MB`);
    const mime = mediaType(await headOf(file), kind);
    if (!mime) throw AppError.badRequest(NOT_MEDIA[kind]);
    await assertDiskRoom(size);
    const id = randomUUID();
    await photoStorage.saveMedia(id, file);
    try {
      return await sequelize.transaction(async (transaction) => {
        await assertQuota(space.id, size, transaction);
        return MemoryMedia.create(
          { id, spaceId: space.id, createdBy: userId, kind, mime, bytes: size },
          { transaction },
        );
      });
    } catch (err) {
      await photoStorage.removeMedia([id]);
      throw err;
    }
  },

  /**
   * Makes these the memory's recordings and videos, in this order. Each is already in it, or staged by `userId` in one
   * of their journals. The ones taken out are deleted: their ids come back, for removeFiles once the transaction is saved.
   */
  async setForMemory(memory, mediaIds, userId, transaction) {
    if (mediaIds.length > MAX_MEMORY_MEDIA)
      throw AppError.badRequest(`אפשר לצרף לחוויה עד ${MAX_MEMORY_MEDIA} הקלטות וסרטונים`);
    const current = await MemoryMedia.findAll({ where: { memoryId: memory.id }, transaction });
    const added = mediaIds.filter((id) => !current.some((row) => row.id === id));
    if (added.length > 0) {
      const waiting = await MemoryMedia.count({
        where: {
          id: { [Op.in]: added },
          ...STAGED,
          createdBy: userId,
          spaceId: { [Op.in]: await spaceService.activeIdsOf(userId, { transaction }) },
        },
        transaction,
      });
      if (waiting !== added.length) throw AppError.badRequest('חלק מההקלטות כבר לא זמינות, נסו לצרף אותן שוב');
    }
    const removed = current.filter((row) => !mediaIds.includes(row.id)).map((row) => row.id);
    await MemoryMedia.destroy({ where: { id: { [Op.in]: removed } }, transaction });
    for (const [position, id] of mediaIds.entries()) {
      await MemoryMedia.update(
        { memoryId: memory.id, spaceId: memory.spaceId, position },
        { where: { id }, transaction },
      );
    }
    return removed;
  },

  removeFiles(ids) {
    return photoStorage.removeMedia(ids);
  },

  /** The file and its type, for a member of the space. */
  async fileOf(space, id) {
    const row = await MemoryMedia.findOne({ where: { id, spaceId: space.id } });
    if (!row) throw AppError.notFound('ההקלטה לא נמצאה');
    return { path: photoStorage.mediaPathFor(row.id), mime: row.mime };
  },

  /** Deletes an upload of `userId` that isn't in a memory yet. */
  async remove(space, userId, id) {
    const row = await MemoryMedia.findOne({ where: { id, spaceId: space.id, createdBy: userId, ...STAGED } });
    if (!row) throw AppError.notFound('ההקלטה לא נמצאה');
    await destroyAll([row]);
  },

  /** With a memory deleted for good. */
  async removeForMemory(memoryId) {
    await destroyAll(await MemoryMedia.findAll({ where: { memoryId }, attributes: ['id'] }));
  },

  /** Uploads that never made it into a memory. */
  async removeAbandoned() {
    const old = new Date(Date.now() - STAGED_MEDIA_TTL_MS);
    await destroyAll(
      await MemoryMedia.findAll({ where: { ...STAGED, createdAt: { [Op.lt]: old } }, attributes: ['id'] }),
    );
  },

  /** Whether the memory holds recordings that someone other than `userId` added. */
  async hasOthers(memoryId, userId) {
    return (await MemoryMedia.count({ where: { memoryId, createdBy: { [Op.ne]: userId } } })) > 0;
  },
};
