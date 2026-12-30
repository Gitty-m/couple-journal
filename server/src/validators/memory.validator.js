import { z } from 'zod';
import { LIMITS } from '../../../client/src/constants/limits.js';
import { isoDate, optionalText, partialWithoutDefaults, requiredText, revision, uuid } from './common.js';

export const memoryFields = {
  title: requiredText(120, 'נא לכתוב מה עשיתם'),
  date: isoDate,
  mood: z.string().trim().min(1).max(16).default('❤️'),
  text: z.string().trim().max(LIMITS.memoryText).default(''),
  place: optionalText(120),
};

export const MAX_MEMORY_PHOTOS = LIMITS.memoryPhotos;
export const MAX_IMPORT_PHOTOS = LIMITS.importPhotos;

export const createMemorySchema = z.object({
  ...memoryFields,
  // All of the memory's photos, in order. Left out of an update, its photos stay as they are.
  photoIds: z
    .array(uuid)
    .max(MAX_IMPORT_PHOTOS)
    .refine((ids) => new Set(ids).size === ids.length, 'אותה תמונה הופיעה פעמיים')
    .optional(),
  // Its voice recordings and videos, in order (mediaService.setForMemory). Left out of an update, they stay.
  mediaIds: z
    .array(uuid)
    .max(LIMITS.memoryMedia, `אפשר לצרף לחוויה עד ${LIMITS.memoryMedia} הקלטות וסרטונים`)
    .refine((ids) => new Set(ids).size === ids.length, 'אותה הקלטה הופיעה פעמיים')
    .optional(),
  // The event it tells about. Only when creating: editing never changes it.
  eventId: uuid.optional(),
  // The browser's own id for it: saved again, because the answer was lost, it is the same memory.
  clientKey: uuid.optional(),
});

export const updateMemorySchema = partialWithoutDefaults(
  createMemorySchema.omit({ eventId: true, clientKey: true }),
).extend({
  revision,
});
