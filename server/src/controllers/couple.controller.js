import { coupleService } from '../services/couple.service.js';

export const coupleController = {
  async createInvite(req, res) {
    res.status(201).json(await coupleService.createInvite(req.user.id));
  },

  async join(req, res) {
    res.status(201).json(await coupleService.join(req.user.id, req.body.code));
  },

  async update(req, res) {
    res.json(await coupleService.updateProfile(req.user.id, req.body));
  },

  async disconnect(req, res) {
    await coupleService.disconnect(req.user.id);
    res.status(204).end();
  },
};
