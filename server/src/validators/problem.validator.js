import { z } from 'zod';
import { requiredText } from './common.js';

const detail = z.string().trim().min(1).max(120).optional();

/** Only these details, and each only if whoever wrote left it in. Anything else is refused, so nothing goes unseen. */
export const problemSchema = z.object({
  text: requiredText(1000, 'נא לכתוב מה קרה'),
  details: z
    .object({ version: detail, browser: detail, screen: detail, page: detail, error: detail })
    .strict()
    .default({}),
});
