import { z } from 'zod';
import { PROFILE_VISIBILITIES } from '../models/Profile.js';
import { requiredText } from './common.js';

/** 3–30 lowercase latin letters, digits, dots or underscores; not starting or ending with a dot or underscore. */
export const HANDLE_PATTERN = /^(?![._])(?!.*[._]$)[a-z0-9._]{3,30}$/;

export const handle = z
  .string({ error: (issue) => (issue.input === undefined ? 'נא לבחור שם משתמש' : undefined) })
  .trim()
  .toLowerCase()
  .regex(HANDLE_PATTERN, 'שם משתמש: 3–30 אותיות באנגלית, ספרות, נקודה או קו תחתון');

export const updateProfileSchema = z.object({
  handle: handle.optional(),
  displayName: requiredText(60, 'נא לכתוב שם לפרופיל').optional(),
  bio: z.string().trim().max(160, 'עד 160 תווים').optional(),
  visibility: z.enum(PROFILE_VISIBILITIES).optional(),
});

export const handleQuerySchema = z.object({ handle: z.string().trim().toLowerCase().max(40) });
