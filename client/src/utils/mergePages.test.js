import { expect, test } from 'vitest';
import { mergePages } from './mergePages.js';

const mergeFeed = mergePages('publishedAt');

// Memories named by the minute they were published.
const memory = (minute) => ({ id: `m${minute}`, publishedAt: `2026-05-01T10:${minute}:00.000Z` });
const page = (minutes, full = true) => ({
  items: minutes.map(memory),
  nextBefore: full ? memory(minutes.at(-1)).publishedAt : null,
});
const ids = (feed) => feed.items.map((m) => m.id);

test('new memories come in on top, and the pages already loaded stay', () => {
  const shown = page([40, 30, 20, 10]);
  const merged = mergeFeed(shown, page([50, 40]));
  expect(ids(merged)).toEqual(['m50', 'm40', 'm30', 'm20', 'm10']);
  expect(merged.nextBefore).toBe(shown.nextBefore);
});

test('a memory that is no longer shared goes', () => {
  expect(ids(mergeFeed(page([40, 30, 20, 10]), page([40, 20])))).toEqual(['m40', 'm20', 'm10']);
});

test('a feed that fits in one page is simply replaced', () => {
  expect(mergeFeed(page([40, 30, 20]), page([40], false))).toEqual(page([40], false));
  expect(mergeFeed(page([40, 30]), page([40, 30]))).toEqual(page([40, 30]));
});
