export const MAX_ZOOM = 60;
/** How long the trails take to be drawn, all together. */
export const DRAW_MS = 6500;
/** While the trails are drawn the globe turns once; then it sways around the last place. */
const SWAY = { degrees: 14, periodMs: 16_000 };
const MAX_LAT = 80;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/**
 * Where the globe looks: around `home` by itself, until someone moves it. With `still` (reduced motion) nothing moves by
 * itself. `onZoom` hears every zoom.
 */
export function createCamera(home, { still, onZoom }) {
  const started = performance.now();
  let center = { ...home };
  let zoom = 1;
  let flight = null; // Where it is on its way to: { from, to, start, ms }
  let touched = false; // Whoever moved the globe has it: it stops swaying

  const drawing = (now) => now - started < DRAW_MS;

  function followFlight(now) {
    const { from, to, start, ms } = flight;
    const t = Math.min(1, (now - start) / ms);
    const mix = (key) => from[key] + (to[key] - from[key]) * easeInOut(t);
    center = { lng: mix('lng'), lat: mix('lat') };
    zoom = clamp(Math.exp(mix('log')), 1, MAX_ZOOM);
    if (t === 1) flight = null;
    onZoom(zoom);
  }

  function sway(now) {
    const t = now - started;
    if (drawing(now)) center = { ...home, lng: home.lng - 360 * (1 - easeInOut(t / DRAW_MS)) };
    else center.lng = home.lng + SWAY.degrees * Math.sin(((t - DRAW_MS) / SWAY.periodMs) * 2 * Math.PI);
  }

  return {
    get center() {
      return center;
    },
    get zoom() {
      return zoom;
    },
    /** Moves to where it should be now: in flight, turning while the trails are drawn, swaying, or where it was left. */
    update(now) {
      if (flight) followFlight(now);
      else if (!touched && !still) sway(now);
    },
    /** How much of the trails shows by now, from 0 to 1. */
    drawn: (now) => (still ? 1 : Math.min(1, (now - started) / DRAW_MS)),
    isMoving: (now) => Boolean(flight) || (!still && (!touched || drawing(now))),
    /** Someone took hold of it. */
    hold() {
      flight = null;
      touched = true;
    },
    turnBy(lng, lat) {
      center = { lng: center.lng + lng, lat: clamp(center.lat + lat, -MAX_LAT, MAX_LAT) };
    },
    fly(to, ms = 900) {
      touched = true;
      // The short way round
      const lng = center.lng + ((((to.lng - center.lng) % 360) + 540) % 360) - 180;
      const target = { lng, lat: clamp(to.lat, -MAX_LAT, MAX_LAT), log: Math.log(clamp(to.zoom, 1, MAX_ZOOM)) };
      flight = { from: { ...center, log: Math.log(zoom) }, to: target, start: performance.now(), ms: still ? 1 : ms };
    },
  };
}
