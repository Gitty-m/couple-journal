import { blockService } from '../services/block.service.js';

export const blockController = {
  async list(req, res) {
    res.json(await blockService.list(req.viewer));
  },

  async block(req, res) {
    await blockService.block(req.viewer, req.params.profileId);
    res.status(204).end();
  },

  async unblock(req, res) {
    await blockService.unblock(req.viewer, req.params.profileId);
    res.status(204).end();
  },
};
