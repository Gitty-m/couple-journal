import { Idea } from '../models/index.js';
import { IDEA_SUGGESTIONS } from '../data/ideaSuggestions.js';
import { createUserOwnedCrudService } from './userOwnedCrud.service.js';

const crud = createUserOwnedCrudService(Idea, {
  order: [['createdAt', 'DESC']],
  notFoundMessage: 'הרעיון לא נמצא',
});

export const ideaService = {
  ...crud,

  list(userId, category) {
    return crud.list(userId, category ? { category } : {});
  },

  getSuggestions() {
    return IDEA_SUGGESTIONS;
  },
};
