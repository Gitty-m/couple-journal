import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { Op } from 'sequelize';
import { LIMITS } from '../../../client/src/constants/limits.js';
import { MemoryMedia, sequelize } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { mediaType } from '../utils/mediaType.js';
import { memoryAttachments } from './memoryAttachments.js';
import { assertDiskRoom, assertQuota } from './storageRoom.service.js';
import { photoStorage } from './photoStorage.service.js';

export const MAX_MEMORY_MEDIA = LIMITS.memoryMedia;
export const MAX_MEDIA_BYTES = Object.freeze({
  audio: LIMITS.mediaMb.audio * 1024 * 1024,
  video: LIMITS.mediaMb.video * 1024 * 1024,
});
/** An upload nobody saved waits as long as the draft it may belong to (memoryDrafts): a voice note can't be picked again. */
const STAGED_MEDIA_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** An upload not in a memory yet, and not one taken out of a memory either (those wait in the trash). */
const STAGED = Object.freeze({ memoryId: null, removedAt: null });
// Taken out of a memory, it waits in the trash as long as a deleted memory or photo does (trashWindow.js)
const ofMemory = (memoryId) => ({ [Op.or]: [{ memoryId }, { removedFromMemoryId: memoryId }] });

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
const attachments = memoryAttachments({
  Model: MemoryMedia,
  staged: STAGED,
  destroyAll,
  max: MAX_MEMORY_MEDIA,
  fields: ['kind', 'mime'],
  words: {
    someGone: 'חלק מההקלטות כבר לא זמינות, נסו לצרף אותן שוב',
    tooMany: `אפשר לצרף לחוויה עד ${MAX_MEMORY_MEDIA} הקלטות וסרטונים`,
    notInTrash: 'ההקלטה לא נמצאה בסל המחזור',
    memoryInTrash: 'החוויה של ההקלטה בסל המחזור. משחזרים קודם אותה',
    full: `בחוויה כבר יש ${MAX_MEMORY_MEDIA} הקלטות וסרטונים`,
  },
});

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

  /** The memory's recordings and videos, in this order (memoryAttachments.setForMemory). */
  setForMemory: attachments.setForMemory,

  removeFiles(ids) {
    return photoStorage.removeMedia(ids);
  },

  /** Which of these uploads of `userId` still wait to be saved in a memory. */
  findWaiting(space, userId, ids) {
    return MemoryMedia.findAll({
      where: { id: { [Op.in]: ids }, spaceId: space.id, createdBy: userId, ...STAGED },
      attributes: ['id', 'spaceId', 'kind', 'mime'],
    });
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

  // In a memory and in the trash, as photos are (memoryAttachments.js)
  removeForMemory: attachments.removeForMemory,
  listRemoved: attachments.listRemoved,
  restore: attachments.restore,
  purge: attachments.purge,
  purgeExpired: attachments.purgeExpired,

  /** Uploads that never made it into a memory. */
  async removeAbandoned() {
    const old = new Date(Date.now() - STAGED_MEDIA_TTL_MS);
    await destroyAll(
      await MemoryMedia.findAll({ where: { ...STAGED, createdAt: { [Op.lt]: old } }, attributes: ['id'] }),
    );
  },

  /** Whether the memory holds recordings that someone other than `userId` added. */
  async hasOthers(memoryId, userId) {
    return (await MemoryMedia.count({ where: { ...ofMemory(memoryId), createdBy: { [Op.ne]: userId } } })) > 0;
  },
};
