import { activityService } from '../services/activity.service.js';

/** What the signed-in user viewed, liked, shared and saved. Theirs only. */
export const activityController = {
  async list(req, res) {
    res.json(await activityService.list(req.viewer, req.params.list, req.query));
  },

  async view(req, res) {
    await activityService.view(req.viewer, req.user, req.params.memoryId);
    res.status(204).end();
  },

  async clearViews(req, res) {
    await activityService.clearViews(req.user.id);
    res.status(204).end();
  },

  async save(req, res) {
    await activityService.save(req.viewer, req.params.memoryId);
    res.status(204).end();
  },

  async unsave(req, res) {
    await activityService.unsave(req.user.id, req.params.memoryId);
    res.status(204).end();
  },
};
