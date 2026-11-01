import { Idea } from '../models/index.js';
import { IDEA_SUGGESTIONS } from '../data/ideaSuggestions.js';
import { createSpaceScopedCrudService } from './spaceScopedCrud.service.js';

const crud = createSpaceScopedCrudService(Idea, {
  order: [['createdAt', 'DESC']],
  notFoundMessage: 'הרעיון לא נמצא',
});

export const ideaService = {
  ...crud,

  list(space, userId, category) {
    return crud.list(space, userId, category ? { category } : {});
  },

  getSuggestions() {
    return IDEA_SUGGESTIONS;
  },
};
