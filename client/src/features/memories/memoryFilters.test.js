import { describe, expect, test } from 'vitest';
import { filterMemories, placesOf, yearsOf } from './memoryFilters.js';

const memories = [
  { id: 1, date: '2025-08-01', place: 'גליל' },
  { id: 2, date: '2024-05-01', place: ' גליל ' },
  { id: 3, date: '2025-01-03', place: 'Eilat' },
  { id: 4, date: '2023-12-31', place: null },
  { id: 5, date: '2025-02-02', place: 'eilat' },
  { id: 6, date: '2024-06-06', place: 'אילת' },
];

describe('the choices', () => {
  test('years, newest first, each once', () => {
    expect(yearsOf(memories)).toEqual(['2025', '2024', '2023']);
    expect(yearsOf([])).toEqual([]);
  });
  test('places each once whatever the case and spaces, in Hebrew order, none for an empty place', () => {
    expect(placesOf(memories)).toEqual(['אילת', 'גליל', 'Eilat']);
  });
});

describe('filterMemories', () => {
  const ids = (filters) => filterMemories(memories, filters).map((m) => m.id);
  test('by year, by place, by both, or not at all', () => {
    expect(ids({ year: '2025' })).toEqual([1, 3, 5]);
    expect(ids({ place: 'גליל' })).toEqual([1, 2]);
    expect(ids({ place: 'EILAT' })).toEqual([3, 5]);
    expect(ids({ year: '2024', place: 'גליל' })).toEqual([2]);
    expect(ids({})).toEqual([1, 2, 3, 4, 5, 6]);
    expect(ids({ year: '1999' })).toEqual([]);
  });
});
