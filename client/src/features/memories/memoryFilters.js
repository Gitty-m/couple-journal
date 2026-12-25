const collator = new Intl.Collator('he');
const placeKey = (place) => place?.trim().toLocaleLowerCase() || '';

/** The years the memories are from, newest first, as strings ("2025"). */
export function yearsOf(memories) {
  return [...new Set(memories.map((m) => m.date.slice(0, 4)))].sort((a, b) => b.localeCompare(a));
}

/** The places the memories are at, each once (as first written), in Hebrew order. */
export function placesOf(memories) {
  const byKey = new Map();
  for (const { place } of memories)
    if (placeKey(place) && !byKey.has(placeKey(place))) byKey.set(placeKey(place), place.trim());
  return [...byKey.values()].sort(collator.compare);
}

/** The memories of `year` at `place`; an empty one doesn't filter. */
export function filterMemories(memories, { year = '', place = '' }) {
  return memories.filter(
    (m) => (!year || m.date.startsWith(`${year}-`)) && (!place || placeKey(m.place) === placeKey(place)),
  );
}
