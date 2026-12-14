import { Vector3 } from 'three';

const RADIANS = Math.PI / 180;
const DAY_MS = 86_400_000;
/** Noon of January 1st, 2000 (UTC), from which the sun's place is counted. */
const J2000 = Date.UTC(2000, 0, 1, 12);

/** The point over { lat, lng } on a globe with a radius of 1: north is up (y), and Greenwich on the x axis. */
export function toVector({ lat, lng }, radius = 1) {
  const [phi, theta] = [lat * RADIANS, lng * RADIANS];
  const onGround = new Vector3(Math.cos(phi) * Math.cos(theta), Math.sin(phi), -Math.cos(phi) * Math.sin(theta));
  return onGround.multiplyScalar(radius);
}

/** Degrees brought to between -180 and 180: the short way around. */
export const shortWay = (degrees) => (((degrees % 360) + 540) % 360) - 180;

/** Where the sun is right overhead at `date`, to about a degree. */
export function sunOver(date) {
  const days = (date.getTime() - J2000) / DAY_MS;
  const anomaly = (357.529 + 0.98560028 * days) * RADIANS;
  const longitude = (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RADIANS;
  const tilt = 23.439 * RADIANS;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude)) / RADIANS;
  const earthTurn = 280.46062 + 360.98564737 * days;
  return { lat: Math.asin(Math.sin(tilt) * Math.sin(longitude)) / RADIANS, lng: shortWay(ascension - earthTurn) };
}

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** From 0 to 1 as `value` goes from `from` to `to`, softly at both ends. */
export function smoothstep(from, to, value) {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}
