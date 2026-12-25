import { describe, expect, test } from 'vitest';
import { parseIsoDate } from './dates.js';
import { agoLabel, eventToRecap, memoryOfTheDay } from './onThisDay.js';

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

describe('"how was it?"', () => {
  const event = (date, more) => ({ id: `event-${date}`, type: 'date', date, yearly: false, ...more });
  const asked = (events, memories = []) => eventToRecap(events, memories, parseIsoDate('2026-12-13'))?.date ?? null;

  test('about a date or a trip, from the day after and for a week', () => {
    expect(asked([event('2026-12-12')])).toBe('2026-12-12');
    expect(asked([event('2026-12-06', { type: 'trip' })])).toBe('2026-12-06');
    for (const day of ['2026-12-13', '2026-12-14', '2026-12-05']) expect(asked([event(day)]), day).toBe(null);
    // The clocks went back in between: still 7 days
    expect(eventToRecap([event('2026-10-20')], [], parseIsoDate('2026-10-27'))).toBeTruthy();
    expect(asked([])).toBe(null);
  });

  test('never about other kinds, yearly events, or one that was dismissed', () => {
    for (const type of ['anniversary', 'birthday', 'met', 'other'])
      expect(asked([event('2026-12-12', { type })]), type).toBe(null);
    expect(asked([event('2026-12-12', { yearly: true })])).toBe(null);
    expect(asked([event('2026-12-12', { recapDismissedAt: '2026-12-13T08:00:00Z' })])).toBe(null);
  });

  test('not once it was written about, or anything was written about that day', () => {
    const events = [event('2026-12-12')];
    expect(asked(events, [{ date: '2026-12-11', eventId: 'event-2026-12-12' }])).toBe(null);
    expect(asked(events, [{ date: '2026-12-12', eventId: null }])).toBe(null);
    expect(asked(events, [{ date: '2026-12-11', eventId: null }])).toBe('2026-12-12');
  });

  test('a trip only once it is over, and of its days, only what is linked to it is about it', () => {
    const trip = (endDate) => [event('2026-12-01', { type: 'trip', endDate })];
    expect(asked(trip('2026-12-12'))).toBe('2026-12-01');
    expect(asked(trip('2026-12-13'))).toBe(null);
    expect(asked(trip('2026-12-05'))).toBe(null);
    expect(asked(trip('2026-12-12'), [{ date: '2026-12-04' }])).toBe('2026-12-01');
    expect(asked(trip('2026-12-12'), [{ date: '2026-12-04', eventId: 'event-2026-12-01' }])).toBe(null);
  });

  test('the last one first, and the one before it after that', () => {
    const events = [event('2026-12-08'), event('2026-12-11'), event('2026-12-10')];
    expect(asked(events)).toBe('2026-12-11');
    expect(asked(events, [{ date: '2026-12-11' }])).toBe('2026-12-10');
    expect(events.map((e) => e.date)).toEqual(['2026-12-08', '2026-12-11', '2026-12-10']); // Not reordered
  });
});
