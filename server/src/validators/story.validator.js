import { z } from 'zod';
import { STORY_BACKGROUNDS, STORY_KINDS, STORY_VISIBILITIES } from '../models/Story.js';
import { uuid } from './common.js';
import { MAX_TAGS } from './social.validator.js';

/** Multipart fields arrive as strings; empty means "not given". */
const blankToUndefined = (value) => (value === '' ? undefined : value);

/** Fields of a new story (multipart: a photo story also sends the image files). tagProfileIds is comma-separated. */
export const createStorySchema = z
  .object({
    kind: z.enum(STORY_KINDS, { message: 'סוג סטורי לא תקין' }),
    text: z.string().trim().max(300, 'עד 300 תווים').default(''),
    background: z.preprocess(blankToUndefined, z.enum(STORY_BACKGROUNDS).default('rose')),
    refProfileId: z.preprocess(blankToUndefined, uuid.optional()),
    refMemoryId: z.preprocess(blankToUndefined, uuid.optional()),
    visibility: z.preprocess(blankToUndefined, z.enum(STORY_VISIBILITIES).default('private')),
    tagProfileIds: z.preprocess(
      (value) => (value ? String(value).split(',').filter(Boolean) : []),
      z.array(uuid).max(MAX_TAGS, `אפשר לתייג עד ${MAX_TAGS} פרופילים`),
    ),
    // Size of the photo, for a photo story (the browser resized it already).
    width: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(20000).optional()),
    height: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(20000).optional()),
  })
  .superRefine((story, ctx) => {
    if (story.kind === 'text' && !story.text) {
      ctx.addIssue({ code: 'custom', path: ['text'], message: 'נא לכתוב משהו' });
    }
    if (story.kind === 'profile' && !story.refProfileId) {
      ctx.addIssue({ code: 'custom', path: ['refProfileId'], message: 'נא לבחור פרופיל להמליץ עליו' });
    }
    if (story.kind === 'memory' && !story.refMemoryId) {
      ctx.addIssue({ code: 'custom', path: ['refMemoryId'], message: 'נא לבחור חוויה' });
    }
  });
