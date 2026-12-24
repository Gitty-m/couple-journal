import { spaceService } from '../services/space.service.js';
import { coupleService } from '../services/couple.service.js';

export const coupleController = {
  async getInvite(req, res) {
    res.json({ invite: await coupleService.getInvite(req.user.id) });
  },

  async createInvite(req, res) {
    res.status(201).json(await coupleService.createInvite(req.user.id));
  },

  async cancelInvite(req, res) {
    await coupleService.cancelInvites(req.user.id);
    res.status(204).end();
  },

  async join(req, res) {
    res.status(201).json(await coupleService.join(req.user.id, req.body.code));
  },

  async update(req, res) {
    res.json(await coupleService.updateProfile(req.user.id, req.body));
  },

  async ended(req, res) {
    res.json({ spaces: await spaceService.listRecentlyEnded(req.user.id) });
  },

  async disconnect(req, res) {
    await coupleService.disconnect(req.user.id);
    res.status(204).end();
  },
};
