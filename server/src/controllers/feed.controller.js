import { socialMemoryService } from '../services/socialMemory.service.js';

export const feedController = {
  async feed(req, res) {
    res.json(await socialMemoryService.feed(req.viewer, req.query));
  },
};
