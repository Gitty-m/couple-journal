const located = (photo) => photo.latitude != null && photo.longitude != null;

/**
 * Where a memory happened, from where its photos were taken: the photo nearest to their middle. That's always a
 * real spot, never the sea between the two ends of a trip. Null when no photo has a location.
 */
export function placeOf(memory) {
  const photos = (memory.photos ?? []).filter(located);
  if (!photos.length) return null;
  const lat = photos.reduce((sum, p) => sum + p.latitude, 0) / photos.length;
  const lng = photos.reduce((sum, p) => sum + p.longitude, 0) / photos.length;
  const distance = (p) => (p.latitude - lat) ** 2 + (p.longitude - lng) ** 2;
  const nearest = photos.reduce((best, p) => (distance(p) < distance(best) ? p : best));
  return { lat: nearest.latitude, lng: nearest.longitude };
}

/** The memories that can go on the map, in the order given (newest first), each with its place. */
export function mapPins(memories) {
  return (memories ?? []).flatMap((memory) => {
    const place = placeOf(memory);
    return place ? [{ memory, ...place }] : [];
  });
}
