import { userService } from '../services/user.service.js';

export const userController = {
  getMe(req, res) {
    res.json({ user: req.user });
  },

  async updateMe(req, res) {
    const user = await userService.updateProfile(req.user, req.body);
    res.json({ user });
  },
};
