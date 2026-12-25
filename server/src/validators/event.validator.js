import { z } from 'zod';
import { EVENT_CALENDARS, EVENT_REPEATS, EVENT_TYPES } from '../models/Event.js';
import { isoDate, partialWithoutDefaults, requiredText, revision, timeOfDay, uuid } from './common.js';

export const createEventSchema = z.object({
  type: z.enum(EVENT_TYPES, { error: 'סוג אירוע לא תקין' }),
  title: requiredText(100, 'נא לתת שם לאירוע'),
  date: isoDate,
  time: timeOfDay.nullable().default(null),
  endDate: isoDate.nullable().default(null),
  yearly: z.boolean().default(false),
  calendar: z.enum(EVENT_CALENDARS, { error: 'לוח שנה לא תקין' }).default('gregorian'),
  afterSunset: z.boolean().default(false),
  repeat: z.enum(EVENT_REPEATS, { error: 'חזרה לא תקינה' }).nullable().default(null),
  repeatUntil: isoDate.nullable().default(null),
  notes: z.string().trim().max(1000).default(''),
  // The browser's own id for it: saved again, because the answer was lost, it is the same event.
  clientKey: uuid.optional(),
});

export const updateEventSchema = partialWithoutDefaults(createEventSchema.omit({ clientKey: true })).extend({
  revision,
});
