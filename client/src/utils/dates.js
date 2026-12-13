const DAY_MS = 86_400_000;

/** Parses YYYY-MM-DD as a local date (avoids the UTC shift of `new Date(iso)`). */
export function parseIsoDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toIsoDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function formatDate(value, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  const date = typeof value === 'string' ? parseIsoDate(value) : value;
  return date.toLocaleDateString('he-IL', options);
}

export const formatWeekdayDate = (value) => formatDate(value, { weekday: 'long', day: 'numeric', month: 'long' });

/** "עכשיו", "לפני 5 דק׳", "לפני 3 שע׳", "אתמול", "לפני 4 ימים", then the date. For timestamps (ISO strings with time). */
export function timeAgo(value) {
  const date = new Date(value);
  const minutes = Math.floor((Date.now() - date) / 60_000);
  if (minutes < 1) return 'עכשיו';
  if (minutes < 60) return `לפני ${minutes} דק׳`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `לפני ${hours} שע׳`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'אתמול';
  if (days < 7) return `לפני ${days} ימים`;
  return date.toLocaleDateString('he-IL', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Whole days from one local day to another (rounded, since a day can have 23 or 25 hours). */
export const daysBetween = (from, to) => Math.round((to - from) / DAY_MS);

export const daysUntil = (date) => daysBetween(startOfToday(), date);

/** Time elapsed since a date, as total days plus a years/months/days breakdown. */
export function timeSince(startIso) {
  const start = parseIsoDate(startIso);
  const today = startOfToday();

  let months = (today.getFullYear() - start.getFullYear()) * 12 + today.getMonth() - start.getMonth();
  if (addMonths(start, months) > today) months -= 1;
  const days = daysBetween(addMonths(start, months), today);

  return { years: Math.floor(months / 12), months: months % 12, days, totalDays: daysBetween(start, today) };
}

/** The next date an event happens on; yearly events roll over to next year. */
export function nextOccurrence(event) {
  const base = parseIsoDate(event.date);
  if (!event.yearly) return base;

  const today = startOfToday();
  const thisYear = dateInYear(base, today.getFullYear());
  return thisYear >= today ? thisYear : dateInYear(base, today.getFullYear() + 1);
}

/** Events still ahead, soonest first, each with `next` (Date) and `daysLeft`. */
export function upcomingEvents(events) {
  return events
    .map((event) => {
      const next = nextOccurrence(event);
      return { ...event, next, daysLeft: daysUntil(next) };
    })
    .filter((event) => event.daysLeft >= 0)
    .sort((a, b) => a.next - b.next);
}

/** One-time events that already happened, most recent first. */
export function pastEvents(events) {
  return events
    .filter((event) => !event.yearly && daysUntil(parseIsoDate(event.date)) < 0)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function relativeDayLabel(daysLeft) {
  if (daysLeft === 0) return 'היום!';
  if (daysLeft === 1) return 'מחר';
  return `בעוד ${daysLeft} ימים`;
}

/* ---------- Calendar ---------- */

export function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Same day of the month `months` later, clamped to the month's length (Jan 31 + 1 month → Feb 28). */
export function addMonths(date, months) {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
}

export function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Weeks start on Sunday, as in Israel. */
export function startOfWeek(date) {
  return addDays(date, -date.getDay());
}

/** The 6 weeks (42 days) shown for a month, starting on the Sunday on or before the 1st. */
export function monthGridDays(year, month) {
  const first = startOfWeek(new Date(year, month, 1));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

/** A yearly event's date in `year`; Feb 29 falls on Feb 28 in other years. */
function dateInYear(base, year) {
  const date = new Date(year, base.getMonth(), base.getDate());
  return date.getMonth() === base.getMonth() ? date : new Date(year, base.getMonth() + 1, 0);
}

/**
 * Every date an event happens on between `start` and `end` (inclusive), soonest first, as
 * { event, date }. Yearly events repeat every year from their original date onwards.
 */
export function occurrencesBetween(events, start, end) {
  const occurrences = [];
  for (const event of events) {
    const base = parseIsoDate(event.date);
    if (!event.yearly) {
      if (base >= start && base <= end) occurrences.push({ event, date: base });
      continue;
    }
    for (let year = Math.max(start.getFullYear(), base.getFullYear()); year <= end.getFullYear(); year++) {
      const date = dateInYear(base, year);
      if (date >= start && date <= end) occurrences.push({ event, date });
    }
  }
  return occurrences.sort((a, b) => a.date - b.date);
}

/** Occurrences grouped by day, keyed by YYYY-MM-DD. */
export function groupByDay(occurrences) {
  const byDay = new Map();
  for (const occurrence of occurrences) {
    const key = toIsoDate(occurrence.date);
    byDay.set(key, [...(byDay.get(key) ?? []), occurrence]);
  }
  return byDay;
}
