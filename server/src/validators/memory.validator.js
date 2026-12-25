import { z } from 'zod';
import { isoDate, optionalText, partialWithoutDefaults, requiredText, revision, uuid } from './common.js';

export const MAX_MEMORY_TEXT = 5000;

export const memoryFields = {
  title: requiredText(120, 'נא לכתוב מה עשיתם'),
  date: isoDate,
  mood: z.string().trim().min(1).max(16).default('❤️'),
  text: z.string().trim().max(MAX_MEMORY_TEXT).default(''),
  place: optionalText(120),
};

/** Photos one memory can get by hand. An import can make a larger one, and it stays editable. */
export const MAX_MEMORY_PHOTOS = 50;
export const MAX_IMPORT_PHOTOS = 1000;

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
    .max(10)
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
