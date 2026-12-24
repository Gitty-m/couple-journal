import { describe, expect, test } from 'vitest';
import { hashPin, isValidPin, pinMatches, waitAfter } from './appLock.js';

describe('the lock code', () => {
  test('is 4 to 8 digits', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('12345678')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('123456789')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
  });

  test('is kept only as a salted hash, and only the same code matches it', async () => {
    const stored = await hashPin('2580');
    expect(JSON.stringify(stored)).not.toContain('2580');
    expect(await pinMatches('2580', stored)).toBe(true);
    expect(await pinMatches('2581', stored)).toBe(false);
    expect((await hashPin('2580')).hash).not.toBe(stored.hash); // another salt each time
  });

  test('wrong codes make the next try wait, more each time, up to 5 minutes', () => {
    expect([0, 4].map(waitAfter)).toEqual([0, 0]);
    expect([5, 6, 7, 20].map(waitAfter)).toEqual([30, 60, 120, 300]);
  });
});
