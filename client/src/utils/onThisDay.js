import { addMonths, isSameDay, parseIsoDate, startOfToday } from './dates.js';

/** When there's nothing from this day in other years: exactly this many months ago. */
const MONTHS_AGO = [6, 1];

/** The first one with photos, or else the first one. */
const pick = (found) => found.find(({ memory }) => memory.photos?.length) ?? found[0];

/**
 * A memory from this day in an earlier year, or from exactly half a year or a month ago, as
 * { memory, ago: { unit: 'years' | 'months', value } }, or null. Nothing here is random, so it stays all day.
 */
export function memoryOfTheDay(memories, today = startOfToday()) {
  const fromThisDay = memories
    .map((memory) => {
      const date = parseIsoDate(memory.date);
      return { memory, date, years: today.getFullYear() - date.getFullYear() };
    })
    // From 29 February: the 28th, in other years
    .filter(({ date, years }) => years > 0 && isSameDay(addMonths(date, 12 * years), today))
    .sort((a, b) => b.years - a.years);
  const chosen = pick(fromThisDay);
  if (chosen) return { memory: chosen.memory, ago: { unit: 'years', value: chosen.years } };

  for (const value of MONTHS_AGO) {
    const day = addMonths(today, -value);
    const found = pick(memories.filter((m) => isSameDay(parseIsoDate(m.date), day)).map((memory) => ({ memory })));
    if (found) return { memory: found.memory, ago: { unit: 'months', value } };
  }
  return null;
}

/** "היום לפני שנה", "היום לפני שנתיים", "היום לפני 3 שנים", "היום לפני חצי שנה", "היום לפני חודש" */
export function agoLabel({ unit, value }) {
  if (unit === 'months') return value === 6 ? 'היום לפני חצי שנה' : 'היום לפני חודש';
  if (value === 1) return 'היום לפני שנה';
  if (value === 2) return 'היום לפני שנתיים';
  return `היום לפני ${value} שנים`;
}
