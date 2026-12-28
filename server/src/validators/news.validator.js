import { z } from 'zod';

/** `until`: the time of the newest thing that was on the screen. Without it, everything until now. */
export const seenSchema = z.object({
  until: z.iso
    .datetime({ offset: true })
    .transform((v) => new Date(v))
    .optional(),
});
