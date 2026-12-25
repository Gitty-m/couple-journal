import { z } from 'zod';

/** Years a journal has anything to do with. Past them it's a slip of the finger, and calendars break. */
const FIRST_YEAR = 1000;
const LAST_YEAR = 2200;

/** A calendar date as YYYY-MM-DD that actually exists (rejects 2025-02-30). */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'תאריך לא תקין')
  .refine((value) => {
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }, 'תאריך לא תקין')
  .refine((value) => {
    const year = Number(value.slice(0, 4));
    return year >= FIRST_YEAR && year <= LAST_YEAR;
  }, 'השנה לא נראית נכון');

/** An hour of the day, as "HH:MM". */
export const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'שעה לא תקינה');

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
  z
    .string({ error: (issue) => (issue.input === undefined ? message : undefined) })
    .trim()
    .min(1, message)
    .max(max, `עד ${max} תווים`);

/**
 * The version an edit was written over. Without it the app that sends it is an old one, still open since before an
 * update: it must not overwrite what someone else wrote.
 */
const OLD_APP = 'היומן התעדכן מאז שהמסך הזה נפתח. צריך לרענן את הדף ולשמור שוב';
export const revision = z.number({ error: OLD_APP }).int().positive();

export const uuid = z.string().uuid('מזהה לא תקין');

/**
 * Every field optional, as .partial(), but one left out stays out: zod fills in a default even for an optional field,
 * and an edit that doesn't send it would reset it.
 */
export const partialWithoutDefaults = (schema) =>
  z.object(
    Object.fromEntries(
      Object.entries(schema.shape).map(([key, field]) => [
        key,
        (field instanceof z.ZodDefault ? field.unwrap() : field).optional(),
      ]),
    ),
  );
