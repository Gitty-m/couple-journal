import { HOLIDAYS } from '../constants/hebrewHolidays.js';
import { addDays, toIsoDate } from './dates.js';
import { fromHebrew, isLeapYear, toHebrew } from './hebrewDate.js';

const byYear = new Map();

/** The holidays of a Hebrew year: Map of YYYY-MM-DD → name. */
function holidaysOf(year) {
  if (!byYear.has(year)) {
    const names = new Map();
    for (const { name, month, leapMonth = month, day, days = 1, moves = {}, before = 0 } of HOLIDAYS) {
      const date = fromHebrew({ year, month: isLeapYear(year) ? leapMonth : month, day });
      const first = addDays(date, (moves[date.getDay()] ?? 0) - before);
      for (let i = 0; i < days; i++) names.set(toIsoDate(addDays(first, i)), name);
    }
    byYear.set(year, names);
  }
  return byYear.get(year);
}

/** The holiday on a day, or null. */
export const holidayOn = (date) => holidaysOf(toHebrew(date).year).get(toIsoDate(date)) ?? null;
