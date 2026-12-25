import { z } from 'zod';
import { IDEA_CATEGORIES } from '../models/Idea.js';
import { requiredText, uuid } from './common.js';

export const createIdeaSchema = z.object({
  category: z.enum(IDEA_CATEGORIES, { error: 'קטגוריה לא תקינה' }),
  text: requiredText(500, 'נא לכתוב את הרעיון'),
  // As for an event (event.validator.js)
  clientKey: uuid.optional(),
});
