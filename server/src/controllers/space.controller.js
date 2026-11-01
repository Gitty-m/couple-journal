import { spaceService } from '../services/space.service.js';

export const spaceController = {
  async list(req, res) {
    res.json(await spaceService.listForUser(req.user.id));
  },
};
