import { z } from 'zod';

/** A calendar date as YYYY-MM-DD that actually exists (rejects 2025-02-30). */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'תאריך לא תקין')
  .refine((value) => {
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }, 'תאריך לא תקין');

/** Optional free text: trimmed, empty string becomes null. */
export const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max, `עד ${max} תווים`)
    .transform((v) => v || null)
    .nullable()
    .optional();

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A date that isn't in the future (YYYY-MM-DD). One day of grace: after midnight in Israel it's already tomorrow,
 * while the server's clock, in UTC, still says today.
 */
export const pastIsoDate = isoDate.refine(
  (v) => v <= new Date(Date.now() + DAY_MS).toISOString().slice(0, 10),
  'התאריך לא יכול להיות בעתיד',
);

export const requiredText = (max, message = 'שדה חובה') =>
  z.string({ required_error: message }).trim().min(1, message).max(max, `עד ${max} תווים`);

export const uuid = z.string().uuid('מזהה לא תקין');
