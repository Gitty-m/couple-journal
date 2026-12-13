import { afterEach, beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }));
afterEach(() => void vi.useRealTimers());

test.each([
  // In Israel it's already 01:30 on the 1st of January.
  ['2026-12-31T23:30:00Z', '2027-01-01', '2027-01-02'],
  ['2026-12-13T10:00:00Z', '2026-12-13', '2026-12-15'],
  ['2028-02-28T22:30:00Z', '2028-02-29', '2028-03-01'],
])('at %s, %s is a date that has come and %s is in the future', async (now, today, future) => {
  const { pastIsoDate } = await import('../src/validators/common.js');
  vi.setSystemTime(new Date(now));
  expect(pastIsoDate.safeParse(today).success).toBe(true);
  expect(pastIsoDate.safeParse('2019-06-14').success).toBe(true);
  expect(pastIsoDate.safeParse(future).error.issues[0].message).toBe('התאריך לא יכול להיות בעתיד');
  expect(pastIsoDate.safeParse('2025-02-30').success).toBe(false);
});
