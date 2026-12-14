import { z } from 'zod';
import { EVENT_CALENDARS, EVENT_TYPES } from '../models/Event.js';
import { isoDate, requiredText, revision } from './common.js';

export const createEventSchema = z.object({
  type: z.enum(EVENT_TYPES, { errorMap: () => ({ message: 'סוג אירוע לא תקין' }) }),
  title: requiredText(100, 'נא לתת שם לאירוע'),
  date: isoDate,
  yearly: z.boolean().default(false),
  calendar: z.enum(EVENT_CALENDARS, { errorMap: () => ({ message: 'לוח שנה לא תקין' }) }).default('gregorian'),
  afterSunset: z.boolean().default(false),
  notes: z.string().trim().max(1000).default(''),
});

export const updateEventSchema = createEventSchema.partial().extend({ revision });
