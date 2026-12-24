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

describe('wrong codes on one device', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };

  test('count once for every tab: a tab that read the lock earlier adds to the same count and wait', async () => {
    const { appLock } = await import('./appLock.js');
    appLock.save('u1', { salt: 'aa', hash: 'bb', afterMinutes: 0 });
    const firstTab = appLock.read('u1');
    for (let i = 0; i < 4; i++) appLock.recordFailure('u1', 1000);
    // The second tab, opened before those, doesn't start again from its own copy.
    expect(firstTab.failures).toBeUndefined();
    const fifth = appLock.recordFailure('u1', 1000);
    expect(fifth).toMatchObject({ failures: 5, waitUntil: 31_000 });
    expect(appLock.read('u1').failures).toBe(5);
    appLock.recordSuccess('u1');
    expect(appLock.read('u1')).toMatchObject({ failures: 0, waitUntil: null, hash: 'bb' });
  });

  test("another person's lock on this device is a count of its own", async () => {
    const { appLock } = await import('./appLock.js');
    appLock.save('u2', { salt: 'cc', hash: 'dd', afterMinutes: 1 });
    appLock.recordFailure('u2');
    expect(appLock.read('u2').failures).toBe(1);
    expect(appLock.recordFailure('nobody')).toBeNull();
    expect(appLock.changedBy({ key: 'zugi_own:u2:app-lock' }, 'u2')).toBe(true);
    expect(appLock.changedBy({ key: 'zugi_own:u1:app-lock' }, 'u2')).toBe(false);
  });
});
