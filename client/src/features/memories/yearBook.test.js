import { expect, test } from 'vitest';
import { yearBookOf } from './yearBook.js';

test("a year's book: its memories oldest first, and what they come to", () => {
  const memories = [
    { id: 'c', date: '2025-08-01', place: 'גליל', photos: [{}, {}] },
    { id: 'x', date: '2024-12-31', place: 'אילת', photos: [{}] },
    { id: 'a', date: '2025-01-03', place: 'גליל ', photos: [] },
    { id: 'b', date: '2025-01-20', place: null },
  ];
  const book = yearBookOf(memories, '2025');
  expect(book.memories.map((m) => m.id)).toEqual(['a', 'b', 'c']);
  expect(book).toMatchObject({ count: 3, photos: 2, places: 1, months: 2 });
  expect(book.chapters.map((c) => [c.month, c.memories.map((m) => m.id)])).toEqual([
    ['01', ['a', 'b']],
    ['08', ['c']],
  ]);
  expect(book.coverPhotos).toHaveLength(1);
  expect(yearBookOf(memories, '2023')).toMatchObject({ count: 0, photos: 0, places: 0, months: 0 });
});
