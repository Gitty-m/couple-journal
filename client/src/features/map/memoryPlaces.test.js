import { describe, expect, test } from 'vitest';
import { mapPins, placeOf } from './memoryPlaces.js';

const at = (latitude, longitude) => ({ latitude, longitude });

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

describe('mapPins', () => {
  test('keeps the order and leaves out memories without a place', () => {
    const haifa = { id: 'haifa', photos: [at(32.8, 35)] };
    const nowhere = { id: 'nowhere', photos: [] };
    const eilat = { id: 'eilat', photos: [at(29.5, 34.9)] };
    expect(mapPins([haifa, nowhere, eilat])).toEqual([
      { memory: haifa, lat: 32.8, lng: 35 },
      { memory: eilat, lat: 29.5, lng: 34.9 },
    ]);
  });

  test('is empty while memories are loading', () => {
    expect(mapPins(null)).toEqual([]);
  });
});
