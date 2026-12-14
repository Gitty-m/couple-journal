import { problemService } from '../services/problem.service.js';

export const problemController = {
  async create(req, res) {
    await problemService.create(req.body);
    res.status(204).end();
  },
};
