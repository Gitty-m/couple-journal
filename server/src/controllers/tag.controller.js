import { tagService } from '../services/tag.service.js';

export const tagController = {
  async requests(req, res) {
    res.json(await tagService.requests(req.viewer));
  },

  async approve(req, res) {
    res.json(await tagService.respond(req.viewer, req.params.id, 'approved'));
  },

  async decline(req, res) {
    res.json(await tagService.respond(req.viewer, req.params.id, 'declined'));
  },
};
