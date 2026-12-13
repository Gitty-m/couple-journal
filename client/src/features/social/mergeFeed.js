/**
 * A fresh first page over the memories already shown: the older ones, loaded with "load more", stay below it, so a
 * refresh in the background doesn't throw away the reader's place. `nextBefore` is where the next page starts.
 */
export function mergeFeed(shown, fresh) {
  if (!fresh.nextBefore) return fresh; // The whole feed fits in this page
  const ids = new Set(fresh.items.map((m) => m.id));
  const older = shown.items.filter((m) => !ids.has(m.id) && m.publishedAt <= fresh.nextBefore);
  return older.length ? { items: [...fresh.items, ...older], nextBefore: shown.nextBefore } : fresh;
}
