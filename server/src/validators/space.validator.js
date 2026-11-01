import { z } from 'zod';
import { uuid } from './common.js';

export const moveToSpaceSchema = z.object({
  spaceId: uuid,
});
