import { z } from 'zod';
import { isoDate, requiredText } from './common.js';

export const createMemorySchema = z.object({
  title: requiredText(120, 'נא לכתוב מה עשיתם'),
  date: isoDate,
  mood: z.string().trim().min(1).max(16).default('❤️'),
  text: z.string().trim().max(5000).default(''),
});

export const updateMemorySchema = createMemorySchema.partial();
