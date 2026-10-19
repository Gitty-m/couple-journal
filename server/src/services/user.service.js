import { User } from '../models/index.js';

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

  create(data) {
    return User.create(data);
  },

  updateProfile(user, profile) {
    return user.update(profile);
  },
};
