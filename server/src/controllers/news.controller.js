import { newsService } from '../services/news.service.js';

export const newsController = {
  async get(req, res) {
    res.json(await newsService.news(req.space, req.user.id));
  },

  async markSeen(req, res) {
    await newsService.markSeen(req.space, req.user.id, req.body.until);
    res.status(204).end();
  },
};
