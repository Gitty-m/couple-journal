import { AppError } from '../utils/AppError.js';

/**
 * Builds the standard list/create/update/remove operations for a model whose
 * rows belong to a single user. Every query is scoped by userId, so one user
 * can never read or change another user's rows.
 */
export function createUserOwnedCrudService(Model, { order = [['createdAt', 'DESC']], notFoundMessage } = {}) {
  async function findOwned(userId, id) {
    const row = await Model.findOne({ where: { id, userId } });
    if (!row) throw AppError.notFound(notFoundMessage);
    return row;
  }

  return {
    list(userId, where = {}) {
      return Model.findAll({ where: { ...where, userId }, order });
    },

    create(userId, data) {
      return Model.create({ ...data, userId });
    },

    async update(userId, id, data) {
      const row = await findOwned(userId, id);
      return row.update(data);
    },

    async remove(userId, id) {
      const row = await findOwned(userId, id);
      await row.destroy();
    },
  };
}
