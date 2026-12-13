import { Op } from 'sequelize';
import { AppError } from '../utils/AppError.js';
import { spaceService } from './space.service.js';

/**
 * Builds the standard list/create/update/remove/move operations for a model whose rows
 * belong to a space. Callers pass a `space` already checked by spaceService.getForMember
 * (the requireSpaceMember middleware does this), and every query is scoped by its id.
 *
 * Listing the personal space also returns what's in the user's couple space: the personal journal
 * shows everything the user can see, while the couple journal shows only what's shared.
 * Each row keeps its own spaceId, so updates and deletes go through the space it lives in.
 */
export function createSpaceScopedCrudService(
  Model,
  { order = [['createdAt', 'DESC']], include, notFoundMessage } = {},
) {
  async function findInSpace(space, id, { transaction } = {}) {
    const row = await Model.findOne({ where: { id, spaceId: space.id }, transaction });
    if (!row) throw AppError.notFound(notFoundMessage);
    return row;
  }

  /** Which rows the journal of `space` shows its member `userId`. */
  async function shownIn(space, userId) {
    const couple = space.type === 'personal' && (await spaceService.findActiveCouple(userId));
    return { spaceId: { [Op.in]: couple ? [space.id, couple.id] : [space.id] } };
  }

  return {
    find: findInSpace,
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

    create(space, userId, data) {
      return Model.create({ ...data, spaceId: space.id, createdBy: userId });
    },

    async update(space, id, data) {
      const row = await findInSpace(space, id);
      return row.update(data);
    },

    async remove(space, id) {
      const row = await findInSpace(space, id);
      await row.destroy();
    },

    /** Moves a row to another space the same user belongs to, e.g. sharing a personal idea with the couple. */
    async move(userId, space, id, targetSpaceId) {
      const row = await findInSpace(space, id);
      const target = await spaceService.getForMember(userId, targetSpaceId);
      return row.update({ spaceId: target.id });
    },
  };
}
