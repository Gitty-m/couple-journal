import { treemap } from './treemap.js';

/** However many photos a memory has, or words, more than these don't make its tile larger. */
const MOST_PHOTOS = 10;
const LONG_TEXT = 400;
/** The last memories are always among the tiles, however small: what was just added shows. */
const ALWAYS_NEWEST = 3;
/**
 * How much the sizes differ, from the most to the least: a few large ones that stand out among many small. Many tiles
 * in a small frame come closer to each other first, and when that isn't enough, fewer are shown.
 */
const CONTRAST = [1.7, 1.45, 1.2, 1, 0.8];
/** On average a tile's side is at least this many times `minSide`, which leaves room for large ones. */
const AVERAGE_SIDE = 1.5;

/** How large a memory is on the mosaic, next to the others: the more photos and words, the larger. From 1 to 8. */
export function weightOf({ photos, text }) {
  return 1 + Math.min(photos?.length ?? 0, MOST_PHOTOS) * 0.6 + Math.min((text?.length ?? 0) / LONG_TEXT, 1);
}

/**
 * The tiles of the memories (newest first) in a `width` x `height` frame: { tiles, rest }, where a tile is
 * { memory, x, y, width, height }. When they'd be too small to press or to see (a side under `minSide`), fewer
 * are shown, the largest of them and the newest, and `rest` is a tile for the others, with their `count`.
 */
export function memoryTiles(memories, { width, height, minSide }) {
  if (!memories.length || !width) return { tiles: [], rest: null };
  const byWeight = (a, b) => weightOf(b) - weightOf(a); // Equal ones stay newest first
  const newest = memories.slice(0, ALWAYS_NEWEST);
  const ranked = [...newest, ...memories.slice(ALWAYS_NEWEST).sort(byWeight)];

  const most = Math.floor((width * height) / (minSide * AVERAGE_SIDE) ** 2);
  for (let count = Math.min(ranked.length, Math.max(most, 1)); count > 0; count--) {
    const shown = ranked.slice(0, count).sort(byWeight);
    const left = ranked.length - count;
    const weights = [...shown.map(weightOf), ...(left ? [1] : [])];
    for (const power of CONTRAST) {
      const boxes = treemap(
        weights.map((w) => w ** power),
        width,
        height,
      );
      if (count > 1 && boxes.some((box) => Math.min(box.width, box.height) < minSide)) continue;
      return {
        tiles: shown.map((memory, i) => ({ memory, ...boxes[i] })),
        rest: left ? { count: left, ...boxes.at(-1) } : null,
      };
    }
  }
  return { tiles: [], rest: null };
}
