import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { Op } from 'sequelize';
import { Memory, MemoryMedia, sequelize, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { mediaType } from '../utils/mediaType.js';
import { assertDiskRoom, assertQuota } from './photo.service.js';
import { photoStorage } from './photoStorage.service.js';
import { spaceService } from './space.service.js';
import { assertWriter, EARLY_PURGE_REFUSED } from './spaceScopedCrud.service.js';

/** A memory holds this many recordings and videos at most. */
export const MAX_MEMORY_MEDIA = 10;
/** The largest file of each kind: a voice note of several minutes, a short video from a phone. */
export const MAX_MEDIA_BYTES = Object.freeze({ audio: 20 * 1024 * 1024, video: 100 * 1024 * 1024 });
/** An upload nobody saved waits as long as the draft it may belong to (memoryDrafts): a voice note can't be picked again. */
const STAGED_MEDIA_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** An upload not in a memory yet, and not one taken out of a memory either (those wait in the trash). */
const STAGED = Object.freeze({ memoryId: null, removedAt: null });
const DAY_MS = 24 * 60 * 60 * 1000;
/** Taken out of a memory, it waits as long as a deleted memory or photo does. */
const TRASH_DAYS = 30;
const trashCutoff = () => new Date(Date.now() - TRASH_DAYS * DAY_MS);
const ofMemory = (memoryId) => ({ [Op.or]: [{ memoryId }, { removedFromMemoryId: memoryId }] });

/** A recording or video of this space that waits in the trash. */
async function findRemoved(space, id, transaction) {
  const where = { id, spaceId: space.id, removedAt: { [Op.gt]: trashCutoff() } };
  const row = await MemoryMedia.findOne({ where, transaction });
  if (!row) throw AppError.notFound('ההקלטה לא נמצאה בסל המחזור');
  return row;
}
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
   * of their journals. The ones taken out wait in the trash, whoever took them out and whoever added them; nothing is
   * deleted here, so no ids come back for removeFiles.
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
    await MemoryMedia.update(
      { memoryId: null, position: null, removedFromMemoryId: memory.id, removedAt: new Date(), removedBy: userId },
      { where: { id: { [Op.in]: removed } }, transaction },
    );
    for (const [position, id] of mediaIds.entries()) {
      await MemoryMedia.update(
        { memoryId: memory.id, spaceId: memory.spaceId, position },
        { where: { id }, transaction },
      );
    }
    return [];
  },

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

  /** With a memory deleted for good: its own, and those taken out of it that wait in the trash. */
  async removeForMemory(memoryId) {
    await destroyAll(await MemoryMedia.findAll({ where: ofMemory(memoryId), attributes: ['id'] }));
  },

  /** Recordings and videos taken out of memories in these spaces (`where`: the journal's own, as for memories). */
  async listRemoved(where) {
    const rows = await MemoryMedia.findAll({
      where: { ...where, removedAt: { [Op.gt]: trashCutoff() } },
      attributes: ['id', 'spaceId', 'createdBy', 'kind', 'mime', 'removedFromMemoryId', 'removedAt'],
      include: [{ model: User, as: 'remover', attributes: ['name'] }],
      order: [['removedAt', 'DESC']],
    });
    const memories = await Memory.findAll({
      where: { id: { [Op.in]: rows.map((row) => row.removedFromMemoryId) } },
      attributes: ['id', 'title'],
      paranoid: false,
    });
    const titles = new Map(memories.map((memory) => [memory.id, memory.title]));
    return rows.map((row) => ({
      id: row.id,
      spaceId: row.spaceId,
      createdBy: row.createdBy,
      kind: row.kind,
      mime: row.mime,
      memoryId: row.removedFromMemoryId,
      memoryTitle: titles.get(row.removedFromMemoryId) ?? '',
      deletedByName: row.remover?.name ?? null,
      daysLeft: Math.ceil((row.removedAt - trashCutoff()) / DAY_MS),
    }));
  },

  /** Puts one from the trash back at the end of its memory, which counts as an edit of the memory. */
  async restore(space, id, userId) {
    await sequelize.transaction(async (transaction) => {
      const row = await findRemoved(space, id, transaction);
      // Also one that was shared since, by whoever kept this in their own trash
      const journals = await spaceService.activeIdsOf(userId, { transaction });
      const memory = await Memory.findOne({
        where: { id: row.removedFromMemoryId, spaceId: { [Op.in]: journals } },
        transaction,
      });
      if (!memory)
        throw AppError.conflict('החוויה של ההקלטה בסל המחזור. משחזרים קודם אותה', { code: 'memory_in_trash' });
      const count = await MemoryMedia.count({ where: { memoryId: memory.id }, transaction });
      if (count >= MAX_MEMORY_MEDIA)
        throw AppError.conflict(`בחוויה כבר יש ${MAX_MEMORY_MEDIA} הקלטות וסרטונים`, { code: 'memory_full' });
      await row.update(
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

  /** Deletes one in the trash for good, with its file: early, only whoever added it. */
  async purge(space, id, userId) {
    const row = await findRemoved(space, id);
    assertWriter(row, userId, EARLY_PURGE_REFUSED);
    await destroyAll([row]);
  },

  /** Deletes for good those that have waited in the trash 30 days. */
  async purgeExpired() {
    await destroyAll(
      await MemoryMedia.findAll({ where: { removedAt: { [Op.lte]: trashCutoff() } }, attributes: ['id'] }),
    );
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
    return (await MemoryMedia.count({ where: { ...ofMemory(memoryId), createdBy: { [Op.ne]: userId } } })) > 0;
  },
};
