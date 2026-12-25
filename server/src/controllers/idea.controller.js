import { ideaService } from '../services/idea.service.js';
import { createSpaceScopedCrudController } from './spaceScopedCrud.controller.js';

const crud = createSpaceScopedCrudController(ideaService, 'idea');

export const ideaController = {
  ...crud,

  async list(req, res) {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    res.json(await ideaService.list(req.space, req.user.id, category));
  },

  suggestions(_req, res) {
    res.json(ideaService.getSuggestions());
  },
};
