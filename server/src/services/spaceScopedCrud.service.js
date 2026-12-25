import { Op, UniqueConstraintError } from 'sequelize';
import { User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { spaceService } from './space.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** How long a deleted item can be restored. */
export const TRASH_DAYS = 30;

const trashCutoff = () => new Date(Date.now() - TRASH_DAYS * DAY_MS);

/**
 * The trash of a model whose rows are deleted softly (`paranoid`): they wait `TRASH_DAYS` days, hidden everywhere else.
 * `beforePurge(row)` deletes what the database doesn't, right before the row goes for good.
 */
/** What only whoever wrote a shared row may do (a row whose writer is gone is anyone's). */
export function assertWriter(row, userId, message) {
  if (row.createdBy && row.createdBy !== userId) throw AppError.forbidden(message);
}
export const EARLY_PURGE_REFUSED = 'רק מי שכתב את זה יכול למחוק לצמיתות עכשיו. אחרת זה יימחק לבד כשייגמרו 30 הימים';

function createTrash(Model, { shownIn, order, include = [], notFoundMessage, beforePurge }) {
  async function findDeleted(space, id) {
    const where = { id, spaceId: space.id, deletedAt: { [Op.gt]: trashCutoff() } };
    const row = await Model.findOne({ where, paranoid: false });
    if (!row) throw AppError.notFound(notFoundMessage);
    return row;
  }

  async function purgeRow(row) {
    await beforePurge?.(row);
    await row.destroy({ force: true });
  }

  return {
    /** What this journal's members can restore, last deleted first, with who deleted it and how long is left. */
    async listDeleted(space, userId) {
      const rows = await Model.findAll({
        where: { ...(await shownIn(space, userId)), deletedAt: { [Op.gt]: trashCutoff() } },
        order: [['deletedAt', 'DESC'], ...order],
        include: [...include, { model: User, as: 'deleter', attributes: ['name'] }],
        paranoid: false,
      });
      return rows.map((row) => {
        const { deleter, ...item } = row.toJSON();
        const daysLeft = Math.ceil((row.deletedAt - trashCutoff()) / DAY_MS);
        return { ...item, deletedByName: deleter?.name ?? null, daysLeft };
      });
    },

    async restore(space, id) {
      const row = await findDeleted(space, id);
      row.deletedBy = null;
      await row.restore();
      return row;
    },

    /** Deletes it for good, before its time: only its writer may, since the partner may still want it back. */
    async purge(space, id, userId) {
      const row = await findDeleted(space, id);
      assertWriter(row, userId, EARLY_PURGE_REFUSED);
      await purgeRow(row);
    },

    async purgeExpired() {
      const rows = await Model.findAll({ where: { deletedAt: { [Op.lte]: trashCutoff() } }, paranoid: false });
      for (const row of rows) await purgeRow(row);
    },
  };
}

/**
 * Builds the standard list/create/remove/move operations for a model whose rows
 * belong to a space. Callers pass a `space` already checked by spaceService.getForMember
 * (the requireSpaceMember middleware does this), and every query is scoped by its id.
 *
 * Listing the personal space also returns what's in the user's couple space: the personal journal
 * shows everything the user can see, while the couple journal shows only what's shared.
 * Each row keeps its own spaceId, so updates and deletes go through the space it lives in.
 *
 * Editing is the service's own, over `findToEdit`. A `paranoid` model also gets a trash (createTrash).
 */
export function createSpaceScopedCrudService(
  Model,
  { order = [['createdAt', 'DESC']], include, notFoundMessage, beforePurge } = {},
) {
  async function findInSpace(space, id, { transaction } = {}) {
    const row = await Model.findOne({ where: { id, spaceId: space.id }, transaction });
    if (!row) throw AppError.notFound(notFoundMessage);
    return row;
  }

  /**
   * The row, to be edited by someone who read its version `revision`. If it was edited since, nothing is saved, and the
   * answer carries the row as it is now. Must run in the transaction that saves it: one edit at a time.
   */
  async function findToEdit(space, id, revision, { transaction }) {
    const row = await findInSpace(space, id, { transaction });
    if (row.revision !== revision) {
      const current = await Model.findOne({ where: { id, spaceId: space.id }, order, include, transaction });
      throw AppError.conflict('מישהו שינה את זה בזמן שכתבתם', { code: 'edit_conflict', current });
    }
    row.revision += 1;
    return row;
  }

  /** Which rows the journal of `space` shows its member `userId`. */
  async function shownIn(space, userId) {
    const couple = space.type === 'personal' && (await spaceService.findActiveCouple(userId));
    return { spaceId: { [Op.in]: couple ? [space.id, couple.id] : [space.id] } };
  }

  const hasTrash = Boolean(Model.options.paranoid);

  return {
    ...(hasTrash && createTrash(Model, { shownIn, order, include, notFoundMessage, beforePurge })),
    find: findInSpace,
    findToEdit,
    shownIn,

    async list(space, userId, where = {}) {
      return Model.findAll({ where: { ...where, ...(await shownIn(space, userId)) }, order, include });
    },

    /** One row, if this journal lists it. For reading only: changes go through the space the row lives in. */
    async get(space, userId, id) {
      const row = await Model.findOne({ where: { id, ...(await shownIn(space, userId)) }, order, include });
      if (!row) throw AppError.notFound(notFoundMessage);
      return row;
    },

    /**
     * With a `clientKey` the user already saved with (the answer was lost, or it was sent from two tabs), it is the same
     * row, with what it says now unless it was edited since. `isRepeat` is then set on it.
     */
    async create(space, userId, data) {
      const row = { ...data, spaceId: space.id, createdBy: userId };
      const findSaved = () =>
        data.clientKey && Model.findOne({ where: { createdBy: userId, clientKey: data.clientKey }, paranoid: false });
      let saved = await findSaved();
      if (!saved) {
        try {
          return await Model.create(row);
        } catch (err) {
          // Both came at once, and the other one was first
          saved = err instanceof UniqueConstraintError && (await findSaved());
          if (!saved) throw err;
        }
      }
      if (saved.deletedAt) throw AppError.notFound('זה כבר נשמר, והועבר לסל המחזור');
      if (saved.spaceId !== space.id) throw AppError.conflict('זה כבר נשמר ביומן אחר');
      if (!(saved.revision > 1)) await saved.update(data);
      saved.isRepeat = true;
      return saved;
    },

    /** To the trash. A row with no trash (ideas) is gone at once, so in the couple journal only its writer may. */
    async remove(space, id, userId) {
      const row = await findInSpace(space, id);
      if (!hasTrash) assertWriter(row, userId, 'רק מי שכתב את הרעיון יכול למחוק אותו');
      if (hasTrash) row.deletedBy = userId;
      await row.destroy();
    },

    /**
     * Moves a row to another space the same user belongs to, e.g. sharing a personal idea with the couple.
     * Taking a shared row out of the couple space would hide it from the partner, so only its writer may.
     * `sharedAt` is when it came to the couple's: that is when it's news to the partner (newsService).
     */
    async move(userId, space, id, targetSpaceId) {
      const row = await findInSpace(space, id);
      if (space.type === 'couple' && row.createdBy !== userId) throw AppError.notFound(notFoundMessage);
      const target = await spaceService.getForMember(userId, targetSpaceId);
      if (target.id === row.spaceId) return row;
      return row.update({ spaceId: target.id, sharedAt: target.type === 'couple' ? new Date() : null });
    },
  };
}
