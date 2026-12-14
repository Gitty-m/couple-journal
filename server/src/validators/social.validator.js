import { z } from 'zod';
import { MEMORY_VISIBILITIES } from '../models/Memory.js';
import { requiredText, uuid } from './common.js';

/** Where a page of a list ends: the timestamp of its last item; the next page starts before it. */
const before = z.string().datetime({ offset: true, message: 'נקודת המשך לא תקינה' }).optional();

export const MAX_TAGS = 10;

export const pageQuerySchema = z.object({ before });

export const feedQuerySchema = z.object({
  tab: z.enum(['following', 'explore']).default('following'),
  before,
});

export const directoryQuerySchema = z.object({
  q: z.string().trim().max(40).optional(),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
});

/** ?as=<spaceId>: which of the signed-in user's profiles is looking (likes, follows, blocks). */
export const viewerQuerySchema = z.object({ as: uuid.optional() }).passthrough();

/** A page of the user's own lists, looking as one of their profiles. */
export const activityQuerySchema = z.object({ as: uuid.optional(), before });

export const memoryVisibilitySchema = z.object({ visibility: z.enum(MEMORY_VISIBILITIES) });

export const memoryTagsSchema = z.object({
  profileIds: z.array(uuid).max(MAX_TAGS, `אפשר לתייג עד ${MAX_TAGS} פרופילים`),
});

export const commentSchema = z.object({
  memoryId: uuid,
  text: requiredText(500, 'נא לכתוב תגובה'),
  // Replying: the comment answered.
  parentId: uuid.optional(),
});
