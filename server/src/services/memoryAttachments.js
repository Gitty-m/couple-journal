import { Op } from 'sequelize';
import { Memory, sequelize, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { spaceService } from './space.service.js';
import { assertWriter, EARLY_PURGE_REFUSED } from './spaceScopedCrud.service.js';
import { daysLeftInTrash, trashCutoff } from './trashWindow.js';

/**
 * What photos and recordings share as things attached to a memory, by the same rules: they join a memory in an order
 * from the uploads that wait (staged); one taken out waits in the trash, whoever took it out and whoever added it; it
 * comes back at the end of its memory, which counts as an edit of the memory; it goes for good early only by whoever
 * added it, and by itself after the trash's days.
 *
 * Each kind keeps its own model, limit and words:
 * - `Model`: Photo or MemoryMedia. `staged`: what marks an upload that waits. `destroyAll(rows)`: deletes rows and files.
 * - `max`: how many one memory holds. `limitOnlyWhenAdding`: photos check it only when some are added, since an import
 *   can make a larger memory and it stays editable; recordings check it on every save.
 * - `fields`: what the trash shows of each besides who, where and when (a photo's size, a recording's kind).
 * - `words`: { someGone, tooMany, notInTrash, memoryInTrash, full }, the errors in this kind's words.
 */
export function memoryAttachments({ Model, staged, destroyAll, max, limitOnlyWhenAdding = false, fields, words }) {
  /** One of this space's that waits in the trash. */
  async function findRemoved(space, id, transaction) {
    const where = { id, spaceId: space.id, removedAt: { [Op.gt]: trashCutoff() } };
    const row = await Model.findOne({ where, transaction });
    if (!row) throw AppError.notFound(words.notInTrash);
    return row;
  }

  /** Whether all of `added` are `userId`'s uploads that wait, in a journal of theirs. */
  async function assertWaiting(added, userId, transaction) {
    const waiting = await Model.count({
      where: {
        id: { [Op.in]: added },
        ...staged,
        createdBy: userId,
        spaceId: { [Op.in]: await spaceService.activeIdsOf(userId, { transaction }) },
      },
      transaction,
    });
    if (waiting !== added.length) throw AppError.badRequest(words.someGone);
  }

  return {
    /**
     * Makes `ids` the memory's own, in this order. Each is in it already, or waits (staged) since `userId` uploaded
     * it. Those of the memory not listed go to the trash. Nothing is deleted here, so no ids come back for removeFiles.
     */
    async setForMemory(memory, ids, userId, transaction) {
      const current = await Model.findAll({ where: { memoryId: memory.id }, transaction });
      const added = ids.filter((id) => !current.some((row) => row.id === id));
      if ((added.length > 0 || !limitOnlyWhenAdding) && ids.length > max) throw AppError.badRequest(words.tooMany);
      if (added.length > 0) await assertWaiting(added, userId, transaction);

      const removed = current.filter((row) => !ids.includes(row.id)).map((row) => row.id);
      await Model.update(
        { memoryId: null, position: null, removedFromMemoryId: memory.id, removedAt: new Date(), removedBy: userId },
        { where: { id: { [Op.in]: removed } }, transaction },
      );
      for (const [position, id] of ids.entries()) {
        await Model.update({ memoryId: memory.id, spaceId: memory.spaceId, position }, { where: { id }, transaction });
      }
      return [];
    },

    /** Those taken out of memories in these spaces (`where`: the journal's own, as for memories), last first. */
    async listRemoved(where) {
      const rows = await Model.findAll({
        where: { ...where, removedAt: { [Op.gt]: trashCutoff() } },
        attributes: ['id', 'spaceId', 'createdBy', ...fields, 'removedFromMemoryId', 'removedAt'],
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
        ...Object.fromEntries(fields.map((field) => [field, row[field]])),
        memoryId: row.removedFromMemoryId,
        memoryTitle: titles.get(row.removedFromMemoryId) ?? '',
        deletedByName: row.remover?.name ?? null,
        daysLeft: daysLeftInTrash(row.removedAt),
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
        if (!memory) throw AppError.conflict(words.memoryInTrash, { code: 'memory_in_trash' });
        const count = await Model.count({ where: { memoryId: memory.id }, transaction });
        if (count >= max) throw AppError.conflict(words.full, { code: 'memory_full' });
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

    /** Deletes one in the trash for good, with its files: early, only whoever added it. */
    async purge(space, id, userId) {
      const row = await findRemoved(space, id);
      assertWriter(row, userId, EARLY_PURGE_REFUSED);
      await destroyAll([row]);
    },

    /** Deletes for good those that have waited in the trash its days. */
    async purgeExpired() {
      await destroyAll(await Model.findAll({ where: { removedAt: { [Op.lte]: trashCutoff() } }, attributes: ['id'] }));
    },

    /** With a memory deleted for good: its own, and those taken out of it that wait in the trash. */
    async removeForMemory(memoryId) {
      const where = { [Op.or]: [{ memoryId }, { removedFromMemoryId: memoryId }] };
      await destroyAll(await Model.findAll({ where, attributes: ['id'] }));
    },
  };
}
