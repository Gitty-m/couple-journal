// Groups photos into "moments": photos taken close together in time and place, e.g. one evening or one trip.
// Pure functions over plain photo objects { id, takenAt: Date, takenOn: 'YYYY-MM-DD', latitude, longitude }.

/** A pause this long between two photos starts a new moment... */
const MAX_GAP_MS = 4 * 60 * 60 * 1000;
/** ...and so does moving this far. */
const MAX_DISTANCE_KM = 25;
/** Moments in the same place away from home are one trip if the gap between them is shorter than this. */
const TRIP_GAP_MS = 30 * 60 * 60 * 1000;
/** The area photographed on the most days is "home" if it has at least this many days; days at home stay separate. */
const HOME_MIN_DAYS = 5;

const EARTH_RADIUS_KM = 6371;
const toRadians = (deg) => (deg * Math.PI) / 180;

const hasLocation = (photo) => photo.latitude != null && photo.longitude != null;

function distanceKm(a, b) {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** Splits photos (sorted by takenAt) into sessions of nearby time and place. */
export function splitIntoSessions(photos) {
  const sessions = [];
  let current = null;
  let lastLocated = null;

  for (const photo of photos) {
    const prev = current?.photos.at(-1);
    const tooLate = prev && photo.takenAt - prev.takenAt > MAX_GAP_MS;
    const tooFar = hasLocation(photo) && lastLocated && distanceKm(lastLocated, photo) > MAX_DISTANCE_KM;

    if (!current || tooLate || tooFar) {
      current = { photos: [] };
      sessions.push(current);
      lastLocated = null;
    }
    current.photos.push(photo);
    if (hasLocation(photo)) lastLocated = photo;
  }
  return sessions;
}

/** The average location of the located photos in a session, or null. */
export function centerOf(photos) {
  const located = photos.filter(hasLocation);
  if (located.length === 0) return null;
  return {
    latitude: located.reduce((sum, p) => sum + p.latitude, 0) / located.length,
    longitude: located.reduce((sum, p) => sum + p.longitude, 0) / located.length,
  };
}

/** The place name, or a ~10 km grid cell when there's a location but no name. Null without a location. */
function areaOf(session) {
  if (session.place) return session.place;
  const center = centerOf(session.photos);
  return center ? `${center.latitude.toFixed(1)},${center.longitude.toFixed(1)}` : null;
}

/** The area with the most photographed days, if there are enough of them to call it home. */
function findHome(sessions) {
  const days = new Map();
  for (const session of sessions) {
    if (!session.area) continue;
    if (!days.has(session.area)) days.set(session.area, new Set());
    for (const photo of session.photos) days.get(session.area).add(photo.takenOn);
  }
  const [area, daySet] = [...days].sort((a, b) => b[1].size - a[1].size)[0] ?? [];
  return daySet?.size >= HOME_MIN_DAYS ? area : null;
}

/**
 * Joins neighbouring sessions that belong together (sessions may carry a `place` name):
 * the same area away from home within TRIP_GAP_MS (a weekend away), or the same day where one of them has no location.
 */
export function mergeSessions(sessions) {
  const withArea = sessions.map((session) => ({ ...session, photos: [...session.photos], area: areaOf(session) }));
  const home = findHome(withArea);

  const merged = [];
  for (const session of withArea) {
    const prev = merged.at(-1);
    const gap = prev && session.photos[0].takenAt - prev.photos.at(-1).takenAt;
    const sameTrip = prev && session.area && session.area === prev.area && session.area !== home && gap < TRIP_GAP_MS;
    const sameDayNoLocation =
      prev && (!session.area || !prev.area) && session.photos[0].takenOn === prev.photos.at(-1).takenOn;

    if (sameTrip || sameDayNoLocation) {
      prev.photos.push(...session.photos);
      prev.place ??= session.place;
      prev.area ??= session.area;
    } else {
      merged.push(session);
    }
  }
  return merged;
}

/** Up to `count` photos spread across the moment: first, last and evenly in between. */
export function samplePhotos(photos, count) {
  if (photos.length <= count) return photos;
  if (count === 1) return [photos[0]];
  return Array.from({ length: count }, (_, i) => photos[Math.round((i * (photos.length - 1)) / (count - 1))]);
}
