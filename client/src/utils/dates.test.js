import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  addMonths,
  daysUntil,
  groupByDay,
  monthGridDays,
  nextOccurrence,
  occurrencesBetween,
  parseIsoDate,
  pastEvents,
  relativeDayLabel,
  startOfWeek,
  timeSince,
  toIsoDate,
  upcomingEvents,
} from './dates.js';

/** Sets "now" to a local time in Israel (the time zone is set in vitest.config.js). */
const setNow = (...local) => vi.setSystemTime(new Date(...local));

beforeEach(() => {
  vi.useFakeTimers();
  setNow(2026, 11, 13, 9, 0); // 13 December 2026
});
afterEach(() => vi.useRealTimers());

describe('local dates', () => {
  test('the tests run in Israel, where the UTC date is yesterday just after midnight', () => {
    setNow(2026, 6, 10, 0, 30);
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-07-09');
    expect(toIsoDate()).toBe('2026-07-10');
  });

  test('YYYY-MM-DD is read as a local day and written back the same', () => {
    const date = parseIsoDate('2026-03-01');
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2026, 2, 1, 0]);
    expect(toIsoDate(date)).toBe('2026-03-01');
  });
});

describe('daysUntil', () => {
  test('counts whole days across both clock changes', () => {
    setNow(2026, 2, 26, 23, 0); // the clock moves forward on 27 March 2026
    expect(daysUntil(parseIsoDate('2026-03-28'))).toBe(2);
    setNow(2026, 9, 24, 23, 0); // and back on 25 October 2026
    expect(daysUntil(parseIsoDate('2026-10-26'))).toBe(2);
  });

  test('today is 0 and yesterday is negative', () => {
    expect(daysUntil(parseIsoDate('2026-12-13'))).toBe(0);
    expect(daysUntil(parseIsoDate('2026-12-12'))).toBe(-1);
  });

  test('labels read naturally', () => {
    expect([0, 1, 5].map(relativeDayLabel)).toEqual(['היום!', 'מחר', 'בעוד 5 ימים']);
  });
});

describe('timeSince', () => {
  test('is zero on the first day', () => {
    expect(timeSince('2026-12-13')).toEqual({ years: 0, months: 0, days: 0, totalDays: 0 });
  });

  test('breaks down years, months and days', () => {
    expect(timeSince('2024-12-13')).toEqual({ years: 2, months: 0, days: 0, totalDays: 730 });
    expect(timeSince('2025-12-14')).toEqual({ years: 0, months: 11, days: 29, totalDays: 364 });
  });

  test('from the end of a month, a shorter month is whole on its last day', () => {
    setNow(2026, 1, 28, 9, 0);
    expect(timeSince('2026-01-31')).toEqual({ years: 0, months: 1, days: 0, totalDays: 28 });
    setNow(2026, 2, 1, 9, 0);
    expect(timeSince('2026-01-31')).toEqual({ years: 0, months: 1, days: 1, totalDays: 29 });
  });
});

describe('upcoming and past events', () => {
  const birthday = { id: 'birthday', date: '1995-12-20', yearly: true };
  const anniversary = { id: 'anniversary', date: '2020-06-01', yearly: true };
  const today = { id: 'today', date: '2026-12-13', yearly: false };
  const trip = { id: 'trip', date: '2026-08-01', yearly: false };
  const date = { id: 'date', date: '2026-11-01', yearly: false };

  test('a yearly event comes back this year, or next year once it has passed', () => {
    expect(toIsoDate(nextOccurrence(birthday))).toBe('2026-12-20');
    expect(toIsoDate(nextOccurrence(anniversary))).toBe('2027-06-01');
  });

  test('29 February comes on the day the calendar shows it', () => {
    const leap = { date: '2024-02-29', yearly: true };
    expect(toIsoDate(nextOccurrence(leap))).toBe('2027-02-28');
    setNow(2028, 1, 1, 9, 0);
    expect(toIsoDate(nextOccurrence(leap))).toBe('2028-02-29');
  });

  test('upcoming: soonest first, today included, past one-time events left out', () => {
    const upcoming = upcomingEvents([anniversary, trip, birthday, today]);
    expect(upcoming.map((e) => [e.id, e.daysLeft])).toEqual([
      ['today', 0],
      ['birthday', 7],
      ['anniversary', 170],
    ]);
  });

  test('past: one-time events only, most recent first', () => {
    expect(pastEvents([trip, birthday, today, date]).map((e) => e.id)).toEqual(['date', 'trip']);
  });
});

describe('calendar', () => {
  const days = (events, from, to) =>
    occurrencesBetween(events, parseIsoDate(from), parseIsoDate(to)).map((o) => toIsoDate(o.date));

  test('a yearly event repeats from its first year on, never before', () => {
    const event = { date: '2025-05-10', yearly: true };
    expect(days([event], '2024-01-01', '2027-12-31')).toEqual(['2025-05-10', '2026-05-10', '2027-05-10']);
  });

  test('29 February falls on 28 February in other years', () => {
    const event = { date: '2024-02-29', yearly: true };
    expect(days([event], '2024-01-01', '2028-12-31')).toEqual([
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
      '2028-02-29',
    ]);
  });

  test('the first and last day count, and days are grouped in order', () => {
    const events = [
      { id: 'end', date: '2026-05-31', yearly: false },
      { id: 'start', date: '2026-05-01', yearly: false },
      { id: 'after', date: '2026-06-01', yearly: false },
    ];
    const byDay = groupByDay(occurrencesBetween(events, parseIsoDate('2026-05-01'), parseIsoDate('2026-05-31')));
    expect([...byDay.keys()]).toEqual(['2026-05-01', '2026-05-31']);
  });

  test('weeks start on Sunday, and a month shows six of them', () => {
    expect(toIsoDate(startOfWeek(parseIsoDate('2026-12-16')))).toBe('2026-12-13');
    const grid = monthGridDays(2026, 11);
    expect(grid).toHaveLength(42);
    expect([toIsoDate(grid[0]), toIsoDate(grid[41])]).toEqual(['2026-11-29', '2027-01-09']);
  });

  test('a month later never skips a short month', () => {
    expect(toIsoDate(addMonths(parseIsoDate('2026-01-31'), 1))).toBe('2026-02-28');
    expect(toIsoDate(addMonths(parseIsoDate('2026-12-31'), 2))).toBe('2027-02-28');
  });
});
