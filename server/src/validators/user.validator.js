import { z } from 'zod';
import { pastIsoDate, optionalText } from './common.js';

export const updateProfileSchema = z
  .object({
    name: optionalText(50),
    partnerName: optionalText(50),
    relationshipStart: pastIsoDate.nullable().optional(),
    keepViews: z.boolean().optional(),
  })
  .strict();

export const restoreQuerySchema = z.object({ coupleInto: z.enum(['personal', 'couple']).optional() });
