import { describe, expect, test } from 'vitest';
import { addDays, parseIsoDate, toIsoDate } from './dates.js';
import { milestoneLabel, milestonesFor } from './milestones.js';

const TODAY = parseIsoDate('2026-12-13');
const ago = (days) => toIsoDate(addDays(TODAY, -days));
const brief = ({ kind, value, date, daysLeft }) => [kind, value, toIsoDate(date), daysLeft];

describe('milestones', () => {
  test('990 days in, 1,000 days is next, in 10 days', () => {
    const { next, past } = milestonesFor(ago(990), TODAY);
    expect(brief(next)).toEqual(['days', 1000, '2026-12-23', 10]);
    expect(past.map((m) => [m.kind, m.value])).toEqual([
      ['years', 2],
      ['days', 500],
      ['years', 1],
      ['days', 300],
      ['days', 200],
      ['days', 100],
    ]);
  });

  test('on the first day there is everything to look forward to', () => {
    const { next, past } = milestonesFor('2026-12-13', TODAY);
    expect(brief(next)).toEqual(['days', 100, '2027-03-23', 100]);
    expect(past).toEqual([]);
  });

  test('on the day itself it is still the next one, and the day after it has passed', () => {
    expect(brief(milestonesFor('2021-12-13', TODAY).next)).toEqual(['years', 5, '2026-12-13', 0]);
    expect(brief(milestonesFor(ago(500), TODAY).next)).toEqual(['days', 500, '2026-12-13', 0]);
    const { next, past } = milestonesFor('2021-12-12', TODAY);
    expect(brief(past[0])).toEqual(['years', 5, '2026-12-12', -1]);
    expect(next.daysLeft).toBeGreaterThan(0);
  });

  test('after 1,000 days, one every 500 days, however long it has been', () => {
    const { past } = milestonesFor(ago(2600), TODAY);
    const counts = past.filter((m) => m.kind === 'days').map((m) => m.value);
    expect(counts).toEqual([2500, 2000, 1500, 1000, 500, 300, 200, 100]);
    expect(milestonesFor('1966-12-20', TODAY).next).toMatchObject({ kind: 'years', value: 60, daysLeft: 7 });
  });

  test('from 29 February, the anniversary is on the 28th in other years', () => {
    expect(brief(milestonesFor('2024-02-29', parseIsoDate('2027-02-01')).next)).toEqual(['years', 3, '2027-02-28', 27]);
    const leap = milestonesFor('2024-02-29', parseIsoDate('2028-02-20'));
    expect(brief(leap.next)).toEqual(['years', 4, '2028-02-29', 9]);
  });

  test('labels read naturally', () => {
    const labels = [
      { kind: 'days', value: 1000 },
      { kind: 'years', value: 1 },
      { kind: 'years', value: 2 },
      { kind: 'years', value: 7 },
    ].map(milestoneLabel);
    expect(labels).toEqual(['1,000 ימים ביחד', 'שנה ביחד', 'שנתיים ביחד', '7 שנים ביחד']);
  });
});
