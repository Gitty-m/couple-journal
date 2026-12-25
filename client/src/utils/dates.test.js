import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  addMonths,
  daysBetween,
  daysUntil,
  groupByDay,
  monthGridDays,
  movedTo,
  nextOccurrence,
  occurrencesBetween,
  parseIsoDate,
  pastEvents,
  relativeDayLabel,
  spanLabel,
  startOfWeek,
  timeSince,
  toIsoDate,
  upcomingEvents,
  upcomingLabel,
  yearsSince,
} from './dates.js';
import { formatHebrewDay } from './hebrewDate.js';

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

describe('yearly by the Hebrew date', () => {
  const event = (date, more) => ({ id: date, date, yearly: true, calendar: 'hebrew', afterSunset: false, ...more });
  /** The dates it falls on in a range, whole years by default. */
  const on = (e, from, to = from) =>
    occurrencesBetween([e], parseIsoDate(`${from}-01-01`), parseIsoDate(`${to}-12-31`)).map(({ date }) =>
      toIsoDate(date),
    );

  test('it returns on its Hebrew date, from its first year on', () => {
    const purim = event('2026-03-03'); // 14 Adar 5786
    expect(on(purim, 2025, 2028)).toEqual(['2026-03-03', '2027-03-23', '2028-03-12']);
    expect(on({ ...purim, calendar: 'gregorian' }, 2026, 2027)).toEqual(['2026-03-03', '2027-03-03']);
  });

  test('a Gregorian year can have it twice, or not at all', () => {
    const fast = event('2025-12-30'); // 10 Tevet 5786
    expect(on(fast, 2027)).toEqual([]);
    expect(on(fast, 2028)).toHaveLength(2);
  });

  test('both Adars: each in its own in a leap year, and together in an ordinary one', () => {
    const [first, second] = [event('2027-02-21'), event('2027-03-23')]; // 14 Adar I and 14 Adar II 5787
    expect(on(first, 2028)).toEqual(on(second, 2028));
    const [inFirst] = on(first, 2030); // 5790 is a leap year
    const [inSecond] = on(second, 2030);
    expect(daysBetween(parseIsoDate(inFirst), parseIsoDate(inSecond))).toBe(30);
  });

  test('the 30th, in a year whose month has 29 days, is the 1st of the next', () => {
    const last = event('2026-12-10'); // 30 Kislev 5787
    const days = on(last, 2027, 2036).map((day) => formatHebrewDay(parseIsoDate(day)));
    expect(new Set(days)).toEqual(new Set(['ל׳ בכסלו', 'א׳ בטבת']));
  });

  test('after sunset it was already the next Hebrew day; the first time stays on its own date', () => {
    const wedding = event('2026-03-02', { afterSunset: true }); // The evening that began 14 Adar
    expect(on(wedding, 2026, 2027)).toEqual(['2026-03-02', '2027-03-23']);
    // The evening of Rosh Hashanah belongs to the new year
    const eve = event('2026-09-11', { afterSunset: true });
    expect(on(eve, 2026, 2027)).toEqual(['2026-09-11', '2027-10-02']);
    expect(yearsSince(eve, parseIsoDate('2027-10-02'))).toBe(1);
    const day = parseIsoDate(eve.date); // The day view of that evening, still in the old year
    expect(occurrencesBetween([eve], day, day)).toHaveLength(1);
  });

  test('what is next, and how many years it has been, go by the Hebrew calendar', () => {
    const next = (e) => toIsoDate(nextOccurrence(e));
    expect(next(event('2026-03-03'))).toBe('2027-03-23');
    expect(next(event('2020-12-19'))).toBe('2026-12-14'); // 4 Tevet, tomorrow
    expect(next(event('2025-12-23'))).toBe('2026-12-13'); // 3 Tevet, today
    expect(next(event('2025-12-22'))).toBe('2028-01-01'); // 2 Tevet was yesterday: more than 12 months from now
    expect(next(event('2028-05-01'))).toBe('2028-05-01'); // It hasn't happened yet
    expect(yearsSince(event('2025-12-23'), parseIsoDate('2026-12-13'))).toBe(1);
    expect(upcomingEvents([event('2020-12-19')])[0].daysLeft).toBe(1);
  });
});

describe('weekly and monthly', () => {
  const pilates = { id: 'pilates', date: '2026-11-03', repeat: 'weekly' }; // Tuesdays
  const rent = { id: 'rent', date: '2026-01-31', repeat: 'monthly' };
  const course = { id: 'course', date: '2026-10-01', repeat: 'weekly', repeatUntil: '2026-11-26' };

  test('the next time is the next week or month from the first date, and a month keeps the day or its last', () => {
    expect(toIsoDate(nextOccurrence(pilates))).toBe('2026-12-15');
    expect(toIsoDate(nextOccurrence(rent))).toBe('2026-12-31');
    setNow(2027, 1, 1, 9, 0);
    expect(toIsoDate(nextOccurrence(rent))).toBe('2027-02-28');
  });

  test('in the calendar every time from the first date on, until its end', () => {
    const dates = (event, from, to) =>
      occurrencesBetween([event], parseIsoDate(from), parseIsoDate(to)).map((o) => toIsoDate(o.date));
    expect(dates(pilates, '2026-10-20', '2026-11-20')).toEqual(['2026-11-03', '2026-11-10', '2026-11-17']);
    expect(dates(rent, '2026-02-01', '2026-04-30')).toEqual(['2026-02-28', '2026-03-31', '2026-04-30']);
    expect(dates(course, '2026-11-15', '2026-12-31')).toEqual(['2026-11-19', '2026-11-26']);
  });

  test('one that ended is past; one that goes on is never past', () => {
    expect(upcomingEvents([pilates, course, rent]).map((e) => e.id)).toEqual(['pilates', 'rent']);
    expect(pastEvents([pilates, course, rent]).map((e) => e.id)).toEqual(['course']);
  });
});

describe('an hour, and a last day', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date(2027, 1, 5, 12) })); // 5 February 2027
  afterEach(() => vi.useRealTimers());
  const once = (title, date, more) => ({ id: title, title, date, yearly: false, ...more });
  const trip = once('אילת', '2027-02-03', { endDate: '2027-02-07' });
  const titles = (events) => events.map((e) => e.title);

  test('on one day: what goes on for days, then the whole day, then by the hour', () => {
    const events = [
      once('ערב', '2027-02-08', { time: '20:00' }),
      once('בוקר', '2027-02-08', { time: '09:30' }),
      once('כל היום', '2027-02-08'),
      once('סופ״ש', '2027-02-08', { endDate: '2027-02-09' }),
    ];
    const order = ['סופ״ש', 'כל היום', 'בוקר', 'ערב'];
    expect(titles(upcomingEvents(events))).toEqual(order);
    const [start, end] = [new Date(2027, 1, 1), new Date(2027, 1, 28)];
    expect(occurrencesBetween(events, start, end).map((o) => o.event.title)).toEqual(order);
  });

  test('a holiday is ahead until its last day, going on in the middle of it, and past the day after', () => {
    expect(upcomingEvents([trip])[0]).toMatchObject({ daysLeft: 0, ongoing: true });
    expect(upcomingLabel(upcomingEvents([trip])[0])).toBe('עכשיו');
    expect(pastEvents([trip])).toEqual([]);
    vi.setSystemTime(new Date(2027, 1, 3, 12));
    expect(upcomingLabel(upcomingEvents([trip])[0])).toBe('היום!');
    vi.setSystemTime(new Date(2027, 1, 8, 12));
    expect(upcomingEvents([trip])).toEqual([]);
    expect(pastEvents([trip])).toEqual([trip]);
  });

  test('an hour that passed today is nothing to wait for', () => {
    const label = (time) => upcomingLabel(upcomingEvents([{ date: toIsoDate(), time }])[0]);
    expect([label('00:01'), label('23:59'), label(null)]).toEqual(['היום', 'היום!', 'היום!']);
  });

  test('it is on each of its days in the calendar, also when it began before what is shown', () => {
    const [start, end] = [new Date(2027, 1, 5), new Date(2027, 1, 28)];
    const occurrences = occurrencesBetween([trip], start, end);
    expect(occurrences).toEqual([{ event: trip, date: new Date(2027, 1, 3), end: new Date(2027, 1, 7) }]);
    expect([...groupByDay(occurrences, start, end).keys()]).toEqual(['2027-02-05', '2027-02-06', '2027-02-07']);
    expect(occurrencesBetween([trip], new Date(2027, 1, 8), end)).toEqual([]);
  });

  test('its days in words', () => {
    expect(spanLabel('2027-02-03', '2027-02-07')).toBe('3–7 בפברואר');
    expect(spanLabel('2027-02-03', '2027-02-07', { year: true })).toBe('3–7 בפברואר 2027');
    expect(spanLabel('2027-01-28', '2027-02-03')).toBe('28 בינואר – 3 בפברואר');
    expect(spanLabel('2027-12-30', '2028-01-02')).toBe('30 בדצמבר 2027 – 2 בינואר 2028');
  });

  test('when its first day moves, the last one moves with it, but not while a date is being typed', () => {
    expect(movedTo('2027-03-30', trip)).toEqual({ date: '2027-03-30', endDate: '2027-04-03' });
    expect(movedTo('0002-03-30', trip)).toEqual({ date: '0002-03-30' });
    expect(movedTo('', trip)).toEqual({ date: '' });
    expect(movedTo('2027-03-30', once('א', '2027-02-03'))).toEqual({ date: '2027-03-30' });
  });
});
