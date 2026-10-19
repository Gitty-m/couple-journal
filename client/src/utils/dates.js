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

export const formatWeekdayDate = (value) =>
  formatDate(value, { weekday: 'long', day: 'numeric', month: 'long' });

export function daysUntil(date) {
  return Math.round((date - startOfToday()) / DAY_MS);
}

/** Time elapsed since a date, as total days plus a years/months/days breakdown. */
export function timeSince(startIso) {
  const start = parseIsoDate(startIso);
  const today = startOfToday();

  let years = today.getFullYear() - start.getFullYear();
  let months = today.getMonth() - start.getMonth();
  let days = today.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return { years, months, days, totalDays: Math.round((today - start) / DAY_MS) };
}

/** The next date an event happens on; yearly events roll over to next year. */
export function nextOccurrence(event) {
  const base = parseIsoDate(event.date);
  if (!event.yearly) return base;

  const today = startOfToday();
  const thisYear = new Date(today.getFullYear(), base.getMonth(), base.getDate());
  return thisYear >= today ? thisYear : new Date(today.getFullYear() + 1, base.getMonth(), base.getDate());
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

/** How many years a yearly event marks on its next occurrence (e.g. 5th anniversary). */
export function occurrenceNumber(event) {
  if (!event.yearly) return 0;
  return event.next.getFullYear() - parseIsoDate(event.date).getFullYear();
}

export function relativeDayLabel(daysLeft) {
  if (daysLeft === 0) return 'היום!';
  if (daysLeft === 1) return 'מחר';
  return `בעוד ${daysLeft} ימים`;
}
