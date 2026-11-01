import { z } from 'zod';
import { isoDate, optionalText, requiredText } from './common.js';

export const MAX_MEMORY_TEXT = 5000;

export const memoryFields = {
  title: requiredText(120, 'נא לכתוב מה עשיתם'),
  date: isoDate,
  mood: z.string().trim().min(1).max(16).default('❤️'),
  text: z.string().trim().max(MAX_MEMORY_TEXT).default(''),
  place: optionalText(120),
};

export const createMemorySchema = z.object(memoryFields);

export const updateMemorySchema = createMemorySchema.partial();
