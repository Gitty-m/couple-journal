import { geoDistance } from 'd3-geo';

const EARTH_RADIUS_KM = 6371;
export const AROUND_THE_WORLD_KM = 40_075;
/** Memories this close to each other are at one place. */
const SAME_PLACE_KM = 20;
/** A hop shorter than this would be a dot on the globe, so its trail goes the long way: all around the world. */
const DETOUR_UNDER_KM = 900;
const TRAIL_POINTS = 90;
/** Each detour leaves in another direction, as far as can be from the ones before it (the golden angle). */
const GOLDEN_ANGLE = 137.5;

const RANKS = [
  { upToKm: 100, title: 'מחממים מנועים' },
  { upToKm: 1_000, title: 'חורשים את הארץ' },
  { upToKm: 5_000, title: 'עם מזוודה ביד' },
  { upToKm: 15_000, title: 'נוודים בדרגה' },
  { upToKm: AROUND_THE_WORLD_KM, title: 'כמעט סביב העולם' },
  { upToKm: Infinity, title: 'חרשתם את הגלובוס!' },
];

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

export const kmBetween = (a, b) => geoDistance([a.lng, a.lat], [b.lng, b.lat]) * EARTH_RADIUS_KM;

/** The name most of a place's memories give it, or the newest memory's title when none has a place written. */
function nameOf(memories) {
  const counts = new Map();
  for (const { place } of memories) if (place) counts.set(place, (counts.get(place) ?? 0) + 1);
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  return best ? best[0] : memories[0].title;
}

/** The places, the most visited first: { id, name, lat, lng, memories (newest first), since }. */
function placesOf(stops) {
  const groups = [];
  for (const stop of stops.toReversed()) {
    const group = groups.find((g) => kmBetween(g, stop) <= SAME_PLACE_KM);
    if (group) group.memories.push(stop.memory);
    else groups.push({ id: stop.memory.id, lat: stop.lat, lng: stop.lng, memories: [stop.memory] });
  }
  return groups
    .map((group) => ({ ...group, name: nameOf(group.memories), since: group.memories.at(-1).date }))
    .sort((a, b) => b.memories.length - a.memories.length);
}

/**
 * The couple's travels, from their memories (newest first) that have a location: `places`, the `hops` from each to the
 * next one in time, how many `km` that is in all, and the `rank` it earns.
 */
export function journeyOf(memories) {
  const stops = memories
    .flatMap((memory) => {
      const place = placeOf(memory);
      return place ? [{ memory, ...place }] : [];
    })
    .reverse();
  const hops = stops
    .slice(1)
    .map((to, i) => ({ from: stops[i], to, km: kmBetween(stops[i], to) }))
    .filter((hop) => hop.km > 1);
  const km = hops.reduce((sum, hop) => sum + hop.km, 0);
  return { places: placesOf(stops), hops, km, rank: RANKS.find((r) => km < r.upToKm).title };
}

/** The point `degrees` away from { lat, lng } along a great circle that leaves it towards `bearing`. */
function along({ lat, lng }, bearing, degrees) {
  const [phi, theta, delta] = [lat, bearing, degrees].map((d) => (d * Math.PI) / 180);
  const sin = Math.sin(phi) * Math.cos(delta) + Math.cos(phi) * Math.sin(delta) * Math.cos(theta);
  const east = Math.sin(theta) * Math.sin(delta) * Math.cos(phi);
  const north = Math.cos(delta) - Math.sin(phi) * sin;
  return [lng + (Math.atan2(east, north) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, sin))) * 180) / Math.PI];
}

/**
 * The trail of the hop number `i` on the globe, as [lng, lat] points. A far one is the straight way. A near one is a
 * wink: it goes all around the world before it lands, so even weekends nearby plough the whole globe.
 */
export function trailOf({ from, to, km }, i) {
  const end = [to.lng, to.lat];
  if (km >= DETOUR_UNDER_KM) return [[from.lng, from.lat], end];
  const bearing = (i * GOLDEN_ANGLE) % 360;
  const points = Array.from({ length: TRAIL_POINTS }, (_, step) => along(from, bearing, (step * 360) / TRAIL_POINTS));
  return [...points, end];
}
