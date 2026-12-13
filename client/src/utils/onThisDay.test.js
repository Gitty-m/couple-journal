import { describe, expect, test } from 'vitest';
import { parseIsoDate } from './dates.js';
import { agoLabel, memoryOfTheDay } from './onThisDay.js';

const memory = (date, title = date, photos = 0) => ({ date, title, photos: Array(photos).fill({ id: 'photo' }) });
/** What is shown on a day: [label, title], or null. */
function shown(today, ...memories) {
  const found = memoryOfTheDay(memories, parseIsoDate(today));
  return found && [agoLabel(found.ago), found.memory.title];
}

describe('a memory from this day', () => {
  test('the same day in an earlier year', () => {
    expect(shown('2026-12-13', memory('2025-12-12'), memory('2025-12-13'))).toEqual(['היום לפני שנה', '2025-12-13']);
    expect(shown('2026-12-13', memory('2024-12-13'))).toEqual(['היום לפני שנתיים', '2024-12-13']);
    expect(shown('2026-12-13', memory('2019-12-13'))).toEqual(['היום לפני 7 שנים', '2019-12-13']);
  });

  test('of several, one with a photo, then the oldest, then the first in the list', () => {
    const plain = memory('2020-12-13', 'ישנה');
    const recent = memory('2025-12-13', 'עם תמונה', 1);
    expect(shown('2026-12-13', plain, recent)[1]).toBe('עם תמונה');
    expect(shown('2026-12-13', recent, memory('2023-12-13', 'ישנה עם תמונה', 2))[1]).toBe('ישנה עם תמונה');
    expect(shown('2026-12-13', memory('2025-12-13'), plain)[1]).toBe('ישנה');
    expect(shown('2026-12-13', memory('2025-12-13', 'א'), memory('2025-12-13', 'ב'))[1]).toBe('א');
    expect(shown('2026-12-13', memory('2025-12-13', 'א'), memory('2025-12-13', 'ב', 1))[1]).toBe('ב');
  });

  test('from 29 February: the 28th in other years, and only the 29th in a leap year', () => {
    const leap = memory('2024-02-29');
    expect(shown('2027-02-28', leap)).toEqual(['היום לפני 3 שנים', '2024-02-29']);
    expect(shown('2028-02-28', leap)).toBe(null);
    expect(shown('2028-02-29', leap)).toEqual(['היום לפני 4 שנים', '2024-02-29']);
    expect(shown('2028-02-29', memory('2027-02-28'))).toBe(null);
  });

  test('with none, half a year ago and then a month ago', () => {
    const half = memory('2026-06-13');
    const month = memory('2026-11-13', 'חודש', 1);
    expect(shown('2026-12-13', month, half)).toEqual(['היום לפני חצי שנה', '2026-06-13']);
    expect(shown('2026-12-13', month)).toEqual(['היום לפני חודש', 'חודש']);
    expect(shown('2026-12-13', month, half, memory('2025-12-13'))[0]).toBe('היום לפני שנה');
    // 31 August minus six months is the end of February
    expect(shown('2026-08-31', memory('2026-02-28'))).toEqual(['היום לפני חצי שנה', '2026-02-28']);
  });

  test('nothing from today, the future, or any other day', () => {
    expect(shown('2026-12-13', memory('2026-12-13'), memory('2027-12-13'), memory('2026-12-01'))).toBe(null);
    expect(shown('2026-12-13')).toBe(null);
  });
});
