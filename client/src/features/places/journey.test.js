import { geoDistance } from 'd3-geo';
import { describe, expect, test } from 'vitest';
import { journeyOf, placeOf, trailOf } from './journey.js';

const at = (latitude, longitude) => ({ latitude, longitude });
const memory = (id, date, photo, place = '') => ({ id, title: id, date, place, photos: photo ? [photo] : [] });

const TEL_AVIV = at(32.08, 34.78);
const JAFFA = at(32.05, 34.75);
const HAIFA = at(32.8, 34.99);
const PARIS = at(48.86, 2.35);

describe('placeOf', () => {
  test('is null without a located photo', () => {
    expect(placeOf({})).toBeNull();
    expect(placeOf({ photos: [] })).toBeNull();
    expect(placeOf({ photos: [at(null, null), at(32, null)] })).toBeNull();
  });

  test('is the photo nearest the middle: a real spot, not the average', () => {
    const photos = [at(32, 34), at(32.4, 34.4), at(null, null), at(33, 35)];
    expect(placeOf({ photos })).toEqual({ lat: 32.4, lng: 34.4 });
  });

  test('0 is a real coordinate', () => {
    expect(placeOf({ photos: [at(0, 0)] })).toEqual({ lat: 0, lng: 0 });
  });
});

describe('journeyOf', () => {
  // Newest first, as the journal lists them
  const memories = [
    memory('קפה', '2026-05-01', TEL_AVIV, 'תל אביב'),
    memory('פריז', '2026-03-01', PARIS),
    memory('בלי מקום', '2026-02-01', null),
    memory('שקיעה', '2026-01-01', JAFFA, 'תל אביב'),
    memory('גלידה', '2025-12-01', JAFFA, 'יפו'),
    memory('כרמל', '2025-06-01', HAIFA, 'חיפה'),
  ];

  test('gathers memories of one place, the most visited first, under the name most of them give it', () => {
    const { places } = journeyOf(memories);
    expect(places.map((p) => [p.name, p.memories.map((m) => m.id), p.since])).toEqual([
      ['תל אביב', ['קפה', 'שקיעה', 'גלידה'], '2025-12-01'],
      ['פריז', ['פריז'], '2026-03-01'],
      ['חיפה', ['כרמל'], '2025-06-01'],
    ]);
  });

  test('sums the way from each memory to the next one in time', () => {
    const { hops, km, rank } = journeyOf(memories);
    expect(hops.map((h) => [h.from.memory.id, h.to.memory.id])).toEqual([
      ['כרמל', 'גלידה'],
      ['שקיעה', 'פריז'],
      ['פריז', 'קפה'],
    ]);
    expect(km).toBeGreaterThan(6600); // About 85 + 3,290 twice
    expect(km).toBeLessThan(6750);
    expect(rank).toBe('נוודים בדרגה');
  });

  test('with no places, or one, there is no way to go', () => {
    expect(journeyOf([])).toEqual({ places: [], hops: [], km: 0, rank: 'מחממים מנועים' });
    expect(journeyOf([memory('פריז', '2026-03-01', PARIS)])).toMatchObject({ hops: [], km: 0 });
  });

  test('once around the world has a rank of its own', () => {
    const there = at(-33.87, 151.21);
    const many = Array.from({ length: 5 }, (_, i) => memory(`${i}`, `2025-01-0${9 - i}`, i % 2 ? there : TEL_AVIV));
    expect(journeyOf(many).rank).toBe('חרשתם את הגלובוס!');
  });
});

describe('trailOf', () => {
  const hop = (from, to) => {
    const [a, b] = [from, to].map((p) => ({ lat: p.latitude, lng: p.longitude }));
    return { from: a, to: b, km: geoDistance([a.lng, a.lat], [b.lng, b.lat]) * 6371 };
  };

  test('a far hop is the straight way', () => {
    expect(trailOf(hop(TEL_AVIV, PARIS), 0)).toEqual([
      [34.78, 32.08],
      [2.35, 48.86],
    ]);
  });

  test('a near one goes all around the world, each in its own direction, and lands in its place', () => {
    const trails = [0, 1].map((i) => trailOf(hop(TEL_AVIV, HAIFA), i));
    for (const trail of trails) {
      expect(trail[0][0]).toBeCloseTo(34.78);
      expect(trail[0][1]).toBeCloseTo(32.08);
      expect(trail.at(-1)).toEqual([34.99, 32.8]);
      const length = trail.slice(1).reduce((sum, point, i) => sum + geoDistance(trail[i], point), 0);
      expect(length).toBeGreaterThan(2 * Math.PI * 0.98);
    }
    expect(geoDistance(trails[0][20], trails[1][20])).toBeGreaterThan(0.5);
  });
});
