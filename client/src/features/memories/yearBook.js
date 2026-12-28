import { placesOf } from './memoryFilters.js';

/** How many photos the cover of a year's book shows at most. */
const COVER_PHOTOS = 5;

/**
 * One year of the journal as a book: its memories oldest first, by month (`chapters`), what they come to, a few
 * photos for its cover, spread over the year, and which memories turn their photos to the other side (`turned`: every
 * other one that has any).
 */
export function yearBookOf(memories, year) {
  const ofYear = memories
    .filter((m) => m.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt?.localeCompare?.(b.createdAt) || 0);
  const months = new Set(ofYear.map((m) => m.date.slice(5, 7)));
  const chapters = [...months].map((month) => ({
    month,
    memories: ofYear.filter((m) => m.date.slice(5, 7) === month),
  }));
  // The cover: the first photo of memories spread over the year, five at most
  const withPhoto = ofYear.filter((m) => m.photos?.length);
  const step = Math.max(1, withPhoto.length / COVER_PHOTOS);
  const coverPhotos = [];
  for (let i = 0; i < withPhoto.length && coverPhotos.length < COVER_PHOTOS; i += step)
    coverPhotos.push(withPhoto[Math.floor(i)].photos[0]);
  return {
    memories: ofYear,
    chapters,
    coverPhotos,
    turned: new Set(withPhoto.filter((_, i) => i % 2).map((m) => m.id)),
    count: ofYear.length,
    photos: ofYear.reduce((sum, m) => sum + (m.photos?.length ?? 0), 0),
    places: placesOf(ofYear).length,
    months: months.size,
  };
}
