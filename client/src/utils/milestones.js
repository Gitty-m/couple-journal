import { addDays, addMonths, daysBetween, parseIsoDate, startOfToday } from './dates.js';

/** Days together worth marking: these, then every 500. */
const FIRST_DAY_COUNTS = [100, 200, 300, 500];
const DAYS_STEP = 500;
/** How many days ahead the home page starts talking about a milestone. */
const ANNOUNCED_DAYS = 14;
const MEMORIES_STEP = 100;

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

/** The next milestone, when it's close enough to announce: from two weeks before it to the day itself. */
export function closeMilestone(startIso, today = startOfToday()) {
  const { next } = milestonesFor(startIso, today);
  return next && next.daysLeft <= ANNOUNCED_DAYS ? next : null;
}

/**
 * The journal's own milestones: its first memory by date, and every hundredth. Each is
 * { kind: 'memories', value, date, memory }, oldest first. `memories`: in the journal's order, newest first.
 */
export function memoryMilestones(memories) {
  const oldestFirst = [...memories].reverse().sort((a, b) => a.date.localeCompare(b.date));
  return oldestFirst
    .map((memory, i) => ({ kind: 'memories', value: i + 1, date: parseIsoDate(memory.date), memory }))
    .filter(({ value }) => value === 1 || value % MEMORIES_STEP === 0);
}

/**
 * The last `count` milestones of both kinds, newest first. The first memory is always among them, as one more
 * when newer ones pushed it out.
 */
export function wayBehind(startIso, memories, { count, today = startOfToday() }) {
  const past = startIso ? milestonesFor(startIso, today).past : [];
  const all = [...past, ...memoryMilestones(memories)].sort((a, b) => b.date - a.date);
  const isFirstMemory = ({ kind, value }) => kind === 'memories' && value === 1;
  return all.filter((milestone, i) => i < count || isFirstMemory(milestone));
}

/** "1,000 ימים ביחד", "שנה ביחד", "שנתיים ביחד", "5 שנים ביחד", "החוויה הראשונה ביומן", "החוויה ה־100" */
export function milestoneLabel({ kind, value }) {
  if (kind === 'memories') return value === 1 ? 'החוויה הראשונה ביומן' : `החוויה ה־${value.toLocaleString('he-IL')}`;
  if (kind === 'days') return `${value.toLocaleString('he-IL')} ימים ביחד`;
  if (value === 1) return 'שנה ביחד';
  if (value === 2) return 'שנתיים ביחד';
  return `${value} שנים ביחד`;
}
