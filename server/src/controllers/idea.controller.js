import { ideaService } from '../services/idea.service.js';
import { createUserOwnedCrudController } from './userOwnedCrud.controller.js';

const crud = createUserOwnedCrudController(ideaService);

export const ideaController = {
  ...crud,

  async list(req, res) {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    res.json(await ideaService.list(req.user.id, category));
  },

  suggestions(_req, res) {
    res.json(ideaService.getSuggestions());
  },
};
