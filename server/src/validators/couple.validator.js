import { z } from 'zod';
import { pastIsoDate } from './common.js';

export const joinCoupleSchema = z.object({
  code: z
    .string({ error: (issue) => (issue.input === undefined ? 'נא להזין את הקוד' : undefined) })
    .trim()
    .min(4, 'הקוד קצר מדי')
    .max(16, 'הקוד ארוך מדי'),
});

export const updateCoupleSchema = z
  .object({
    relationshipStart: pastIsoDate.nullable().optional(),
  })
  .strict();
