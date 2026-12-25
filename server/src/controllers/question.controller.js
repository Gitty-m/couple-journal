import { questionService } from '../services/question.service.js';

export const questionController = {
  async today(req, res) {
    res.json(await questionService.today(req.space, req.user.id));
  },

  async answer(req, res) {
    res.json(await questionService.answer(req.space, req.user, req.body.text));
  },

  async history(req, res) {
    res.json(await questionService.history(req.space, req.user.id));
  },
};
