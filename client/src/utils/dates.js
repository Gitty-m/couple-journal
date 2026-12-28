import { hebrewReturn, toHebrew } from './hebrewDate.js';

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
  if (days === 2) return 'לפני יומיים';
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

/** The Hebrew date an event happened on. After sunset it was already the next one. */
const hebrewDateOf = (event) => toHebrew(addDays(parseIsoDate(event.date), event.afterSunset ? 1 : 0));

/**
 * The dates between `start` and `end` on which an event returns by its Hebrew date, from the first time on (that one
 * on the date it was given, even after sunset). One for each Hebrew year, so a Gregorian year can have two, or none.
 */
function hebrewOccurrences(event, start, end) {
  const first = hebrewDateOf(event);
  const lastYear = toHebrew(addDays(end, 1)).year; // Its first evening may already belong to the next year
  const dates = [];
  for (let year = Math.max(first.year, toHebrew(start).year); year <= lastYear; year++)
    dates.push(year === first.year ? parseIsoDate(event.date) : hebrewReturn(first, year));
  return dates.filter((date) => date >= start && date <= end);
}

/** How many years after the first time a yearly event falls on `date`, by its own calendar. */
export function yearsSince(event, date) {
  if (event.calendar === 'hebrew') return toHebrew(date).year - hebrewDateOf(event).year;
  return date.getFullYear() - parseIsoDate(event.date).getFullYear();
}

/** The `k`-th return of a weekly or monthly event (0 is its own date). Monthly keeps the day, or the month's last. */
const nthReturn = (event, base, k) => (event.repeat === 'weekly' ? addDays(base, 7 * k) : addMonths(base, k));

/** The dates between `start` and `end` on which a weekly or monthly event happens, up to its `repeatUntil`. */
function repeatOccurrences(event, start, end) {
  const base = parseIsoDate(event.date);
  const until = event.repeatUntil ? parseIsoDate(event.repeatUntil) : null;
  const last = until && until < end ? until : end;
  let k = 0;
  if (start > base)
    k =
      event.repeat === 'weekly'
        ? Math.floor(daysBetween(base, start) / 7)
        : Math.max(0, (start.getFullYear() - base.getFullYear()) * 12 + start.getMonth() - base.getMonth() - 1);
  const dates = [];
  for (let date = nthReturn(event, base, k); date <= last; date = nthReturn(event, base, ++k))
    if (date >= start) dates.push(date);
  return dates;
}

/** The last date a weekly or monthly event happened or will happen on, or null when it goes on. */
function lastReturn(event) {
  if (!event.repeatUntil) return null;
  return repeatOccurrences(event, parseIsoDate(event.date), parseIsoDate(event.repeatUntil)).at(-1);
}

/** The next date an event happens on; yearly events roll over to next year, weekly and monthly ones to their next. */
export function nextOccurrence(event) {
  const base = parseIsoDate(event.date);
  if (event.repeat && !event.yearly) {
    const today = startOfToday();
    const from = base > today ? base : today;
    return repeatOccurrences(event, from, addMonths(from, 2))[0] ?? lastReturn(event);
  }
  if (!event.yearly) return base;

  const today = startOfToday();
  if (event.calendar === 'hebrew') {
    const from = base > today ? base : today;
    return hebrewOccurrences(event, from, addMonths(from, 14))[0]; // A leap year is nearly 13 months
  }
  const thisYear = dateInYear(base, today.getFullYear());
  return thisYear >= today ? thisYear : dateInYear(base, today.getFullYear() + 1);
}

/** The last day of an event that happens once: its only one, unless it goes on for days (`endDate`). */
export const lastDayOf = (event) => parseIsoDate(event.endDate ?? event.date);

/** Of the same day: what goes on for days first, then what has no hour, and then by the hour. */
const byHour = (a, b) => Boolean(b.endDate) - Boolean(a.endDate) || (a.time ?? '').localeCompare(b.time ?? '');

/**
 * An event as it's shown by one of its times: `next` is the day it begins on, and `daysLeft` until then. One that began
 * and isn't over yet is `ongoing`, with nothing left to wait for.
 */
export function withNext(event, next) {
  const daysLeft = daysUntil(next);
  const ongoing = daysLeft < 0 && Boolean(event.endDate) && daysUntil(lastDayOf(event)) >= 0;
  return { ...event, next, daysLeft: ongoing ? 0 : daysLeft, ongoing };
}

/** Events still ahead, or going on now, soonest first, each `withNext`. */
export function upcomingEvents(events) {
  return events
    .map((event) => withNext(event, nextOccurrence(event)))
    .filter((event) => event.daysLeft >= 0)
    .sort((a, b) => a.next - b.next || byHour(a, b));
}

/** One-time events that already happened, and weekly or monthly ones that ended, most recent first. */
export function pastEvents(events) {
  const lastDay = (event) => (event.repeat ? lastReturn(event) : lastDayOf(event));
  const sortedBy = (event) => event.endDate ?? event.date;
  return events
    .filter((event) => !event.yearly && lastDay(event) && daysUntil(lastDay(event)) < 0)
    .sort((a, b) => sortedBy(b).localeCompare(sortedBy(a)));
}

export function relativeDayLabel(daysLeft) {
  if (daysLeft === 0) return 'היום!';
  if (daysLeft === 1) return 'מחר';
  if (daysLeft === 2) return 'בעוד יומיים';
  return `בעוד ${daysLeft} ימים`;
}

/** Whether it was today, and its hour has passed: it's still on its day, but there's nothing to wait for. */
export const isHourPassed = ({ time, ongoing, daysLeft, endDate }) =>
  daysLeft === 0 && !ongoing && !endDate && Boolean(time) && time <= new Date().toTimeString().slice(0, 5);

/** The day an upcoming event is on, in a word: "היום!", "מחר", "בעוד 3 ימים", or "עכשיו" in the middle of it. */
export function upcomingLabel(event) {
  if (event.ongoing) return 'עכשיו';
  return isHourPassed(event) ? 'היום' : relativeDayLabel(event.daysLeft);
}

/**
 * The dates of an event whose first day becomes `date`: the last one moves with it, so it goes on for as many days.
 * `from`: how it was before. A date still being typed ("0002-03-05") moves nothing.
 */
export function movedTo(date, from) {
  if (!from.endDate || !(from.date >= '1000') || !(date >= '1000')) return { date };
  const days = daysBetween(parseIsoDate(from.date), parseIsoDate(from.endDate));
  return { date, endDate: toIsoDate(addDays(parseIsoDate(date), days)) };
}

/** The days from one to another, as short as they can be said: "3–7 בפברואר", "28 בינואר – 3 בפברואר". */
export function spanLabel(from, to, { year = false } = {}) {
  const [start, end] = [from, to].map((day) => (typeof day === 'string' ? parseIsoDate(day) : day));
  const sameYear = start.getFullYear() === end.getFullYear();
  const full = { day: 'numeric', month: 'long', ...((year || !sameYear) && { year: 'numeric' }) };
  if (sameYear && start.getMonth() === end.getMonth()) return `${start.getDate()}–${formatDate(end, full)}`;
  return `${formatDate(start, sameYear ? { day: 'numeric', month: 'long' } : full)} – ${formatDate(end, full)}`;
}

/** When an event is, short, without how it returns: "3 בפברואר · 18:00", "3–7 בפברואר". Its year too, when it isn't this one. */
export function eventDays({ date, endDate, time }) {
  const day = parseIsoDate(date);
  const year = day.getFullYear() !== new Date().getFullYear();
  const days = endDate
    ? spanLabel(date, endDate, { year })
    : formatDate(day, { day: 'numeric', month: 'long', ...(year && { year: 'numeric' }) });
  return time ? `${days} · ${time}` : days;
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
 * { event, date }. Yearly events repeat every year from their original date onwards, each by its own calendar;
 * weekly and monthly ones from their date until their `repeatUntil`. One that goes on for days is one occurrence, with
 * the day it begins on (which may be before `start`) and its last one, `end`.
 */
export function occurrencesBetween(events, start, end) {
  const occurrences = [];
  for (const event of events) {
    const base = parseIsoDate(event.date);
    if (event.repeat && !event.yearly) {
      occurrences.push(...repeatOccurrences(event, start, end).map((date) => ({ event, date })));
      continue;
    }
    if (!event.yearly) {
      const last = lastDayOf(event);
      if (last >= start && base <= end) occurrences.push({ event, date: base, ...(event.endDate && { end: last }) });
      continue;
    }
    if (event.calendar === 'hebrew') {
      occurrences.push(...hebrewOccurrences(event, start, end).map((date) => ({ event, date })));
      continue;
    }
    for (let year = Math.max(start.getFullYear(), base.getFullYear()); year <= end.getFullYear(); year++) {
      const date = dateInYear(base, year);
      if (date >= start && date <= end) occurrences.push({ event, date });
    }
  }
  return occurrences.sort((a, b) => a.date - b.date || byHour(a.event, b.event));
}

/**
 * Occurrences grouped by day, keyed by YYYY-MM-DD, in the order they came. One that goes on for days is in each of its
 * days between `start` and `end`.
 */
export function groupByDay(occurrences, start, end) {
  const byDay = new Map();
  const put = (day, occurrence) => {
    const key = toIsoDate(day);
    byDay.set(key, [...(byDay.get(key) ?? []), occurrence]);
  };
  for (const occurrence of occurrences) {
    const last = occurrence.end ?? occurrence.date;
    for (
      let day = occurrence.date < start ? start : occurrence.date;
      day <= last && !(day > end);
      day = addDays(day, 1)
    )
      put(day, occurrence);
  }
  return byDay;
}
