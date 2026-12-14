import { describe, expect, test } from 'vitest';
import { shortWay, smoothstep, sunOver, toVector } from './earthMath.js';

test('toVector puts the north pole up, Greenwich ahead and the east to the side', () => {
  const near = (point, expected) => point.toArray().forEach((n, i) => expect(n).toBeCloseTo(expected[i], 6));
  near(toVector({ lat: 90, lng: 0 }), [0, 1, 0]);
  near(toVector({ lat: 0, lng: 0 }), [1, 0, 0]);
  near(toVector({ lat: 0, lng: 90 }, 2), [0, 0, -2]);
});

describe('sunOver', () => {
  test('is over the equator and Greenwich at noon on an equinox', () => {
    const { lat, lng } = sunOver(new Date('2026-03-20T12:07:00Z'));
    expect(Math.abs(lat)).toBeLessThan(0.5);
    expect(Math.abs(lng)).toBeLessThan(1.5);
  });

  test('is far north in June and far south in December', () => {
    expect(sunOver(new Date('2026-06-21T12:00:00Z')).lat).toBeCloseTo(23.4, 0);
    expect(sunOver(new Date('2026-12-21T12:00:00Z')).lat).toBeCloseTo(-23.4, 0);
  });

  test('moves west, 15 degrees an hour', () => {
    const morning = sunOver(new Date('2026-12-14T08:00:00Z')).lng;
    expect(morning - sunOver(new Date('2026-12-14T10:00:00Z')).lng).toBeCloseTo(30, 0);
  });
});

test('shortWay never goes more than half way around', () => {
  expect([0, 90, 350, -350, 190, 720].map(shortWay)).toEqual([0, 90, -10, 10, -170, 0]);
});

test('smoothstep stays between 0 and 1', () => {
  expect([-1, 0, 5, 10, 99].map((n) => smoothstep(0, 10, n))).toEqual([0, 0, 0.5, 1, 1]);
});
