import { placesOf } from './memoryFilters.js';

/** The memories of `year`, oldest first, the way a book is read, with what the year comes to. */
export function yearBookOf(memories, year) {
  const ofYear = memories
    .filter((m) => m.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt?.localeCompare?.(b.createdAt) || 0);
  const months = new Set(ofYear.map((m) => m.date.slice(5, 7)));
  return {
    memories: ofYear,
    count: ofYear.length,
    photos: ofYear.reduce((sum, m) => sum + (m.photos?.length ?? 0), 0),
    places: placesOf(ofYear).length,
    months: months.size,
  };
}
