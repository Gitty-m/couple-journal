import { followService } from '../services/follow.service.js';

export const followController = {
  async following(req, res) {
    res.json(await followService.following(req.viewer));
  },

  async followers(req, res) {
    res.json(await followService.followers(req.viewer));
  },

  async follow(req, res) {
    await followService.follow(req.viewer, req.params.profileId);
    res.status(204).end();
  },

  async unfollow(req, res) {
    await followService.unfollow(req.viewer, req.params.profileId);
    res.status(204).end();
  },

  async removeFollower(req, res) {
    await followService.removeFollower(req.viewer, req.params.profileId);
    res.status(204).end();
  },
};
