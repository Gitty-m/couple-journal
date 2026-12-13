import { addDays, addMonths, daysBetween, parseIsoDate, startOfToday } from './dates.js';

/** Days together worth marking: these, then every 500. */
const FIRST_DAY_COUNTS = [100, 200, 300, 500];
const DAYS_STEP = 500;

/** Every milestone up to the first one after `totalDays`. */
function dayCounts(totalDays) {
  const counts = [...FIRST_DAY_COUNTS];
  while (counts.at(-1) < totalDays) counts.push(counts.at(-1) + DAYS_STEP);
  return counts;
}

/**
 * A couple's milestones, from the day they got together: round numbers of days, and anniversaries.
 * Each is { kind: 'days' | 'years', value, date, daysLeft }. `next` is the soonest from `today` on, and
 * `past` is the ones before it, newest first.
 */
export function milestonesFor(startIso, today = startOfToday()) {
  const start = parseIsoDate(startIso);
  const days = dayCounts(daysBetween(start, today)).map((value) => ({
    kind: 'days',
    value,
    date: addDays(start, value),
  }));
  // One more than have passed, whichever side of the anniversary today is on.
  const years = Array.from({ length: Math.max(1, today.getFullYear() - start.getFullYear() + 1) }, (_, i) => ({
    kind: 'years',
    value: i + 1,
    date: addMonths(start, 12 * (i + 1)), // From 29 February: the 28th, in other years
  }));

  const all = [...years, ...days]
    .map((milestone) => ({ ...milestone, daysLeft: daysBetween(today, milestone.date) }))
    .sort((a, b) => a.date - b.date);
  return {
    next: all.find((milestone) => milestone.daysLeft >= 0),
    past: all.filter((milestone) => milestone.daysLeft < 0).reverse(),
  };
}

/** "1,000 ימים ביחד", "שנה ביחד", "שנתיים ביחד", "5 שנים ביחד" */
export function milestoneLabel({ kind, value }) {
  if (kind === 'days') return `${value.toLocaleString('he-IL')} ימים ביחד`;
  if (value === 1) return 'שנה ביחד';
  if (value === 2) return 'שנתיים ביחד';
  return `${value} שנים ביחד`;
}
