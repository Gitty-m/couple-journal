import { z } from 'zod';

/** base64url of exactly `bytes` bytes: an elliptic-curve public key is 65, the shared secret 16. */
const key = (bytes) =>
  z
    .string()
    .regex(/^[A-Za-z0-9_-]+$/, 'מפתח לא תקין')
    .refine((value) => Buffer.from(value, 'base64url').length === bytes, 'מפתח לא תקין');

/** What the browser's PushSubscription.toJSON() gives, as is. */
export const subscribeSchema = z.object({
  endpoint: z.string().max(1000),
  keys: z.object({ p256dh: key(65), auth: key(16) }),
});

export const unsubscribeSchema = z.object({ endpoint: z.string().max(1000) });

export const partnerNewsSchema = z.object({ endpoint: z.string().max(1000), partnerNews: z.boolean() });
