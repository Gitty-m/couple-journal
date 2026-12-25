import { z } from 'zod';
import { uuid } from './common.js';

/** Uploaded recordings and videos to look for (a draft's). */
export const stagedMediaSchema = z.object({ mediaIds: z.array(uuid).max(50) });
