import { describe, expect, test } from 'vitest';
import { addDays, parseIsoDate, toIsoDate } from './dates.js';
import { closeMilestone, memoryMilestones, milestoneLabel, milestonesFor, wayBehind } from './milestones.js';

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

describe('on the home page', () => {
  const announced = (start, today = TODAY) => closeMilestone(start, today)?.value ?? null;

  test('from two weeks before to the day itself', () => {
    expect(announced(ago(990))).toBe(1000);
    expect(announced(ago(986))).toBe(1000);
    expect(announced(ago(985))).toBe(null);
    expect(announced(ago(1000))).toBe(1000);
    expect(announced(ago(1001))).toBe(null);
    expect(announced('2021-12-20')).toBe(5); // An anniversary
  });

  test('nothing before a couple got together', () => {
    expect(announced('2027-01-10')).toBe(null);
  });
});

describe("the journal's own milestones", () => {
  /** As the server lists them: newest first. One a day, the last on `last`. */
  const memories = (count, last = '2026-12-01') =>
    Array.from({ length: count }, (_, i) => {
      const date = toIsoDate(addDays(parseIsoDate(last), -i));
      return { id: `m${count - i}`, date };
    });
  const found = (list) => memoryMilestones(list).map((m) => [milestoneLabel(m), m.memory.id]);

  test('the first memory, and every hundredth', () => {
    expect(found([])).toEqual([]);
    expect(found(memories(1))).toEqual([['החוויה הראשונה ביומן', 'm1']]);
    expect(found(memories(99))).toHaveLength(1);
    expect(found(memories(230))).toEqual([
      ['החוויה הראשונה ביומן', 'm1'],
      ['החוויה ה־100', 'm100'],
      ['החוויה ה־200', 'm200'],
    ]);
    expect(milestoneLabel({ kind: 'memories', value: 1000 })).toBe('החוויה ה־1,000');
  });

  test('of several on the same day, the first is the one added first', () => {
    const sameDay = ['b', 'a'].map((id) => ({ id, date: '2026-12-01' }));
    expect(found(sameDay)).toEqual([['החוויה הראשונה ביומן', 'a']]);
  });

  test('both kinds together, newest first, and the first memory even when others push it out', () => {
    const way = (start, list) => wayBehind(start, list, { count: 4, today: TODAY }).map(milestoneLabel);
    const years = ['7 שנים ביחד', '2,500 ימים ביחד', '6 שנים ביחד', '2,000 ימים ביחד'];
    expect(way('2019-06-14', [])).toEqual(years);
    expect(way('2019-06-14', memories(1, '2019-07-01'))).toEqual([...years, 'החוויה הראשונה ביומן']);
    expect(way('2019-06-14', memories(1))).toEqual(['החוויה הראשונה ביומן', ...years.slice(0, 3)]);
    // From before they were together, or with no date at all
    expect(way('2026-12-01', memories(1, '2020-01-01'))).toEqual(['החוויה הראשונה ביומן']);
    expect(way(null, memories(1))).toEqual(['החוויה הראשונה ביומן']);
    expect(way(null, [])).toEqual([]);
  });
});
