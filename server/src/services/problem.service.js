import { Problem } from '../models/index.js';

/** Problems with the app that people wrote about. Read on the computer that runs it (scripts/reports.js). */
export const problemService = {
  async create({ text, details }) {
    await Problem.create({ text, details });
  },

  count() {
    return Problem.count();
  },

  /** Oldest first. */
  list() {
    return Problem.findAll({ order: [['createdAt', 'ASC']] });
  },

  /** It was dealt with, so it isn't kept. */
  async remove(id) {
    await Problem.destroy({ where: { id } });
  },
};
