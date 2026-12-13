import { describe, expect, test } from 'vitest';
import { memoryTiles, weightOf } from './memoryTiles.js';
import { treemap } from './treemap.js';

const area = ({ width, height }) => width * height;
const overlap = (a, b) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.01 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.01;

/** The tiles fill the frame exactly: all inside it, none over another. */
function expectToFill(tiles, width, height) {
  expect(tiles.reduce((sum, t) => sum + area(t), 0)).toBeCloseTo(width * height, 3);
  for (const [i, t] of tiles.entries()) {
    expect(Math.min(t.x, t.y)).toBeGreaterThanOrEqual(-0.001);
    expect(t.x + t.width).toBeLessThanOrEqual(width + 0.001);
    expect(t.y + t.height).toBeLessThanOrEqual(height + 0.001);
    expect(tiles.slice(i + 1).some((other) => overlap(t, other))).toBe(false);
  }
}

describe('treemap', () => {
  test('tiles fill the frame, with areas in proportion to the weights', () => {
    const weights = [8, 5, 5, 3, 2, 1, 1, 1];
    for (const [width, height] of [
      [1000, 260],
      [360, 240],
      [200, 600],
    ]) {
      const tiles = treemap(weights, width, height);
      expectToFill(tiles, width, height);
      for (const [i, weight] of weights.entries())
        expect(area(tiles[i])).toBeCloseTo((weight / 26) * width * height, 3);
    }
  });

  test('equal tiles come out close to squares', () => {
    for (const { width, height } of treemap(Array(12).fill(1), 400, 300)) expect(width / height).toBeCloseTo(1, 5);
  });
});

describe('memoryTiles', () => {
  const memory = (id, photos = 1, text = '') => ({ id, photos: Array(photos).fill({}), text });
  const many = Array.from({ length: 60 }, (_, i) => memory(i, i % 9, 'מילה '.repeat(i)));
  const ids = (tiles) => tiles.map((t) => t.memory.id).sort((a, b) => a - b);

  test('more photos and more words make a larger tile, up to a point', () => {
    expect(weightOf(memory(1, 0))).toBe(1);
    expect(weightOf(memory(1, 4))).toBeGreaterThan(weightOf(memory(1, 1)));
    expect(weightOf(memory(1, 1, 'א'.repeat(300)))).toBeGreaterThan(weightOf(memory(1, 1)));
    expect(weightOf(memory(1, 500, 'א'.repeat(5000)))).toBe(8);
  });

  test('all of them are there when there is room', () => {
    const { tiles, rest } = memoryTiles(many.slice(0, 20), { width: 1000, height: 260, minSide: 44 });
    expect(ids(tiles)).toEqual(ids(many.slice(0, 20).map((m) => ({ memory: m }))));
    expect(rest).toBeNull();
    expectToFill(tiles, 1000, 260);
  });

  test('on a phone, only what can be pressed, with the newest ones, and a tile for the rest', () => {
    const { tiles, rest } = memoryTiles(many, { width: 360, height: 240, minSide: 44 });
    for (const t of [...tiles, rest]) expect(Math.min(t.width, t.height)).toBeGreaterThanOrEqual(44);
    expect(tiles.length).toBeGreaterThan(8);
    expect(tiles.length + rest.count).toBe(60);
    expect(ids(tiles).slice(0, 3)).toEqual([0, 1, 2]);
    expectToFill([...tiles, rest], 360, 240);
  });

  test('one memory fills the frame, and none is nothing', () => {
    expect(memoryTiles([memory(1)], { width: 300, height: 200, minSide: 44 }).tiles).toEqual([
      expect.objectContaining({ x: 0, y: 0, width: 300, height: 200 }),
    ]);
    expect(memoryTiles([], { width: 300, height: 200, minSide: 44 }).tiles).toEqual([]);
    expect(memoryTiles([memory(1)], { width: null, height: 200, minSide: 44 }).tiles).toEqual([]);
  });
});
