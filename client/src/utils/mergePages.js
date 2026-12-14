/**
 * For lists that come a page at a time, last first by the time in `key`: how a fresh first page goes over what is
 * already shown. The older ones, loaded with "load more", stay below it, so a refresh in the background doesn't throw
 * away the reader's place. `nextBefore` is where the next page starts.
 */
export const mergePages = (key) => (shown, fresh) => {
  if (!fresh.nextBefore) return fresh; // The whole list fits in this page
  const ids = new Set(fresh.items.map((item) => item.id));
  const older = shown.items.filter((item) => !ids.has(item.id) && item[key] <= fresh.nextBefore);
  return older.length ? { items: [...fresh.items, ...older], nextBefore: shown.nextBefore } : fresh;
};
