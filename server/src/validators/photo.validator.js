import { z } from 'zod';
import { isoDate, uuid } from './common.js';
import { MAX_IMPORT_PHOTOS, memoryFields } from './memory.validator.js';

/** Multipart fields arrive as strings; a missing or empty one means "unknown", and so does null, from a copy. */
const blankToUndefined = (value) => (value === null || value === '' || value === 'null' ? undefined : value);
const optionalNumber = (min, max) => z.preprocess(blankToUndefined, z.coerce.number().min(min).max(max).optional());

// Metadata the browser read from the photo's EXIF before uploading it.
export const uploadPhotoSchema = z.object({
  takenAt: z.preprocess(
    blankToUndefined,
    z.string().datetime({ offset: true, message: 'זמן צילום לא תקין' }).optional(),
  ),
  takenOn: z.preprocess(blankToUndefined, isoDate.optional()),
  latitude: optionalNumber(-90, 90),
  longitude: optionalNumber(-180, 180),
  uploadKey: z.preprocess(blankToUndefined, uuid.optional()),
});

const photoIds = (min) => z.array(uuid).min(min).max(MAX_IMPORT_PHOTOS);

export const stagedPhotosSchema = z.object({ photoIds: photoIds(0) });

export const planPhotoImportSchema = z.object({
  photoIds: photoIds(1),
  // The user agreed to send a few small photos of each moment to the AI service.
  useAi: z.boolean().default(false),
});

export const savePhotoImportSchema = z.object({
  moments: z.array(z.object({ ...memoryFields, photoIds: photoIds(1) })).max(MAX_IMPORT_PHOTOS),
  // Photos the user left out of the journal; they're deleted.
  discardPhotoIds: photoIds(0).default([]),
});
