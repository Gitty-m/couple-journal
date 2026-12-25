import { engagementService } from '../services/engagement.service.js';
import { newsService } from '../services/news.service.js';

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
    const comment = await engagementService.addComment(req.viewer, req.body);
    res.status(201).json(comment);
    await newsService.tellOfComment(req.user, comment.id);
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
