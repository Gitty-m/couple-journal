import { z } from 'zod';
import { IDEA_CATEGORIES } from '../models/Idea.js';
import { requiredText } from './common.js';

export const createIdeaSchema = z.object({
  category: z.enum(IDEA_CATEGORIES, { errorMap: () => ({ message: 'קטגוריה לא תקינה' }) }),
  text: requiredText(500, 'נא לכתוב את הרעיון'),
});
