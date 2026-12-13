import { storyService } from '../services/story.service.js';

export const storyController = {
  async feed(req, res) {
    res.json(await storyService.feed(req.viewer));
  },

  async create(req, res) {
    res.status(201).json(await storyService.create(req.viewer, req.space, req.user.id, req.body, req.image));
  },

  async view(req, res) {
    await storyService.markViewed(req.viewer, req.params.id);
    res.status(204).end();
  },

  async remove(req, res) {
    await storyService.remove(req.viewer, req.params.id);
    res.status(204).end();
  },
};
