import { engagementService } from '../services/engagement.service.js';

/** Likes and comments (and likes on comments), made by the acting profile. */
export const engagementController = {
  async like(req, res) {
    await engagementService.like(req.viewer, req.params.memoryId);
    res.status(204).end();
  },

  async unlike(req, res) {
    await engagementService.unlike(req.viewer, req.params.memoryId);
    res.status(204).end();
  },

  async addComment(req, res) {
    res.status(201).json(await engagementService.addComment(req.viewer, req.body));
  },

  async deleteComment(req, res) {
    await engagementService.deleteComment(req.viewer, req.params.id);
    res.status(204).end();
  },

  async likeComment(req, res) {
    await engagementService.likeComment(req.viewer, req.params.id);
    res.status(204).end();
  },

  async unlikeComment(req, res) {
    await engagementService.unlikeComment(req.viewer, req.params.id);
    res.status(204).end();
  },
};
