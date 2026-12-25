import { addMonths, daysBetween, isSameDay, parseIsoDate, startOfToday } from './dates.js';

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

const RECAP_TYPES = ['date', 'trip'];
const RECAP_DAYS = 7;

/**
 * The date or trip to ask "איך היה?" about: the last one, 1 to 7 days ago, that no one wrote about or
 * dismissed. A memory of that day counts as written, even one that isn't linked to it. Null when there's none.
 */
export function eventToRecap(events, memories, today = startOfToday()) {
  const writtenAbout = new Set(memories.flatMap((memory) => [memory.eventId, memory.date]));
  const waiting = events.filter((event) => {
    const daysAgo = daysBetween(parseIsoDate(event.date), today);
    return (
      RECAP_TYPES.includes(event.type) &&
      !event.yearly &&
      !event.repeat &&
      !event.recapDismissedAt &&
      daysAgo >= 1 &&
      daysAgo <= RECAP_DAYS &&
      !writtenAbout.has(event.id) &&
      !writtenAbout.has(event.date)
    );
  });
  return waiting.sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
}
