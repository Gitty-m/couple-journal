import { z } from 'zod';
import { isoDate, optionalText } from './common.js';

export const updateProfileSchema = z
  .object({
    name: optionalText(50),
    partnerName: optionalText(50),
    relationshipStart: isoDate
      .refine((v) => v <= new Date().toISOString().slice(0, 10), 'התאריך לא יכול להיות בעתיד')
      .nullable()
      .optional(),
  })
  .strict();
