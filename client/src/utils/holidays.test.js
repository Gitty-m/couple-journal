import { expect, test } from 'vitest';
import { addDays, parseIsoDate, toIsoDate } from './dates.js';
import { holidayOn } from './holidays.js';

const on = (iso) => holidayOn(parseIsoDate(iso));
/** Every day of a holiday between two dates. */
function daysOf(name, start, end) {
  const days = [];
  for (let day = parseIsoDate(start); toIsoDate(day) <= end; day = addDays(day, 1))
    if (holidayOn(day) === name) days.push(toIsoDate(day));
  return days;
}

test('the holidays of 5787, a leap year, on their days', () => {
  const expected = {
    '2026-09-12': 'ראש השנה',
    '2026-09-13': 'ראש השנה',
    '2026-09-21': 'יום כיפור',
    '2026-09-26': 'סוכות',
    '2026-09-27': 'חול המועד סוכות',
    '2026-10-01': 'חול המועד סוכות',
    '2026-10-02': 'הושענא רבה',
    '2026-10-03': 'שמחת תורה',
    '2027-01-23': 'ט״ו בשבט',
    '2027-03-23': 'פורים',
    '2027-03-24': 'שושן פורים',
    '2027-04-22': 'פסח',
    '2027-04-28': 'שביעי של פסח',
    '2027-05-25': 'ל״ג בעומר',
    '2027-06-04': 'יום ירושלים',
    '2027-06-11': 'שבועות',
    '2027-08-12': 'תשעה באב',
    '2027-08-18': 'ט״ו באב',
  };
  expect(Object.fromEntries(Object.keys(expected).map((day) => [day, on(day)]))).toEqual(expected);
  for (const ordinary of ['2026-09-14', '2026-10-04', '2026-12-13', '2027-02-21']) expect(on(ordinary)).toBe(null);
});

test('Hanukkah is eight days, whether Kislev has 29 or 30', () => {
  expect(daysOf('חנוכה', '2026-11-01', '2027-01-31')).toEqual(
    Array.from({ length: 8 }, (_, i) => toIsoDate(addDays(parseIsoDate('2026-12-05'), i))),
  );
  for (let year = 2026; year < 2036; year++)
    expect(daysOf('חנוכה', `${year}-11-15`, `${year + 1}-01-15`), year).toHaveLength(8);
});

test('the national days move away from Shabbat, and the day of remembrance is always the day before', () => {
  const independence = { 2027: '2027-05-12', 2028: '2028-05-02', 2029: '2029-04-19' }; // As is, from Monday, from Friday
  for (const [year, day] of Object.entries(independence)) {
    expect(daysOf('יום העצמאות', `${year}-04-01`, `${year}-06-01`)).toEqual([day]);
    expect(on(toIsoDate(addDays(parseIsoDate(day), -1)))).toBe('יום הזיכרון');
  }
  expect(daysOf('יום השואה', '2028-04-01', '2028-05-31')).toEqual(['2028-04-24']); // From Sunday
  for (let year = 2026; year < 2056; year++) {
    const [day] = daysOf('יום העצמאות', `${year}-04-01`, `${year}-06-01`);
    expect([2, 3, 4], day).toContain(parseIsoDate(day).getDay()); // Tuesday to Thursday
  }
});

test('the ninth of Av on a Saturday moves to Sunday', () => {
  expect(daysOf('תשעה באב', '2029-07-01', '2029-08-31')).toEqual(['2029-07-22']);
});
