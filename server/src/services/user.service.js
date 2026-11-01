import { sequelize, User } from '../models/index.js';
import { spaceService } from './space.service.js';

export const userService = {
  findById(id) {
    return User.findByPk(id);
  },

  findByEmail(email) {
    return User.findOne({ where: { email: String(email).trim().toLowerCase() } });
  },

  findByGoogleId(googleId) {
    return User.findOne({ where: { googleId } });
  },

  /** Creates the user together with their personal space. */
  create(data) {
    return sequelize.transaction(async (transaction) => {
      const user = await User.create(data, { transaction });
      await spaceService.createPersonal(user.id, { transaction });
      return user;
    });
  },

  updateProfile(user, profile) {
    return user.update(profile);
  },
};
