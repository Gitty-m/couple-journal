import { config } from '../config/index.js';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse';
// Nominatim's usage policy: at most one request per second, with an identifying User-Agent.
const MIN_INTERVAL_MS = 1100;
const TIMEOUT_MS = 6000;
// zoom=10 asks for a city-level name. Coordinates are rounded to ~1 km: that's enough for it, so nothing more exact
// leaves the server, and photos taken near each other share one lookup.
const ZOOM = 10;
const roundCoord = (value) => value.toFixed(2);

const cache = new Map();
let queue = Promise.resolve();
let lastRequestAt = 0;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** "תל אביב-יפו", or "Rome, Italy"-style with the country when it's abroad. */
function toPlaceName({ address } = {}) {
  if (!address) return null;
  const local =
    address.city || address.town || address.village || address.municipality || address.county || address.state;
  if (!local) return address.country || null;
  return address.country_code === 'il' || !address.country ? local : `${local}, ${address.country}`;
}

/** `lat`, `lon`: already rounded. */
async function lookup(lat, lon) {
  const since = Date.now() - lastRequestAt;
  if (since < MIN_INTERVAL_MS) await wait(MIN_INTERVAL_MS - since);
  lastRequestAt = Date.now();

  const params = new URLSearchParams({
    lat,
    lon,
    format: 'jsonv2',
    zoom: String(ZOOM),
    'accept-language': 'he',
  });
  const response = await fetch(`${NOMINATIM_URL}?${params}`, {
    headers: { 'User-Agent': config.geocoding.userAgent },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Nominatim ${response.status}`);
  return toPlaceName(await response.json());
}

/** Turns coordinates into a short place name in Hebrew. Returns null when it can't (off, offline, nothing there). */
export const geocodingService = {
  placeName(latitude, longitude) {
    if (!config.geocoding.enabled || latitude == null || longitude == null) return Promise.resolve(null);

    const rounded = [roundCoord(latitude), roundCoord(longitude)];
    const key = rounded.join();
    if (!cache.has(key)) {
      // Requests run one after another to respect the rate limit.
      const result = queue
        .then(() => lookup(...rounded))
        .catch((err) => {
          console.warn('Geocoding failed:', err.message);
          cache.delete(key);
          return null;
        });
      queue = result;
      cache.set(key, result);
    }
    return cache.get(key);
  },
};
