import { storyService } from '../services/story.service.js';

export const storyController = {
  async feed(req, res) {
    res.json(await storyService.feed(req.viewer));
  },

  async create(req, res) {
    const { width, height, ...data } = req.body;
    const images = {
      full: req.files?.photo?.[0]?.buffer,
      thumb: req.files?.thumb?.[0]?.buffer,
      meta: { width, height },
    };
    res.status(201).json(await storyService.create(req.viewer, req.space, req.user.id, data, images));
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
