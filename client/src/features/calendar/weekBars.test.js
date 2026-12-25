import { expect, test } from 'vitest';
import { groupByDay, monthGridDays, occurrencesBetween, toIsoDate } from '../../utils/dates.js';
import { dayOfSpan, lanesOf, weekBars } from './weekBars.js';

const span = (id, date, endDate) => ({ id, date, endDate, yearly: false });
/** The bars of the six weeks that February 2027 shows (from 31 January). */
function barsOf(events) {
  const days = monthGridDays(2027, 1);
  const byDay = groupByDay(occurrencesBetween(events, days[0], days.at(-1)), days[0], days.at(-1));
  return Array.from({ length: 6 }, (_, i) => {
    const week = days.slice(7 * i, 7 * i + 7);
    return weekBars(
      week,
      week.map((day) => byDay.get(toIsoDate(day)) ?? []),
    );
  });
}

test('a holiday over two weeks is a bar in each, open where it goes on', () => {
  const [first, second, third] = barsOf([span('a', '2027-02-04', '2027-02-08')]);
  expect(first).toMatchObject([{ first: 4, days: 3, lane: 0, startsBefore: false, goesOn: true }]);
  expect(second).toMatchObject([{ first: 0, days: 2, lane: 0, startsBefore: true, goesOn: false }]);
  expect(third).toEqual([]);
});

test('one that began before the month, and ends after it, covers whole weeks', () => {
  const weeks = barsOf([span('a', '2026-12-01', '2027-06-01')]);
  for (const week of weeks) expect(week).toMatchObject([{ first: 0, days: 7, startsBefore: true, goesOn: true }]);
});

test('two at once have a line each, and a line that is free again is used again', () => {
  const [week] = barsOf([
    span('a', '2027-01-31', '2027-02-02'),
    span('b', '2027-02-02', '2027-02-04'),
    span('c', '2027-02-03', '2027-02-05'),
  ]);
  expect(week.map((bar) => bar.lane)).toEqual([0, 1, 0]);
  const lanes = (place) => lanesOf(week, place).map((lane) => lane && [lane.bar.occurrence.event.id, lane.isFirst]);
  expect(lanes(0)).toEqual([['a', true]]);
  expect(lanes(2)).toEqual([
    ['a', false],
    ['b', true],
  ]);
  expect(lanes(5)).toEqual([['c', false]]);
  expect(lanes(6)).toEqual([]);
});

test('which of its days a day is', () => {
  const occurrence = { date: new Date(2027, 1, 3), end: new Date(2027, 1, 7) };
  expect(dayOfSpan(occurrence, new Date(2027, 1, 4))).toBe('יום 2 מתוך 5');
});
