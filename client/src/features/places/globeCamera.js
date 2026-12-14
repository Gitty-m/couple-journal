import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, shortWay, smoothstep, toVector } from './earthMath.js';

export const MAX_ZOOM = 45;
/** How long the trails take to be drawn, all together. */
export const DRAW_MS = 9000;
const FIELD_OF_VIEW = 30;
const HALF_VIEW = (FIELD_OF_VIEW / 360) * Math.PI;
/** How much of the picture the whole globe takes. */
const FILLS = 0.8;
/** It comes in from afar, while the globe turns once; then it keeps turning gently around the last place. */
const ARRIVAL = { zoom: 0.35, ms: 3200 };
const SWAY = { degrees: 16, periodMs: 40_000 };
/** Coming close, the look leans towards the horizon. */
const LEAN = { degrees: 42, from: Math.log(3), to: Math.log(MAX_ZOOM * 0.6) };
const MAX_LAT = 80;

const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t) => 1 - (1 - t) ** 3;

/**
 * Where the globe is seen from: around `home` by itself, until someone moves it. With `still` (reduced motion) nothing
 * moves by itself. `onZoom` hears every zoom. `view` is the camera to draw with.
 */
export function createCamera(home, { still, onZoom }) {
  const view = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.01, 100);
  const started = performance.now();
  let center = { ...home };
  let zoom = still ? 1 : ARRIVAL.zoom;
  let flight = null; // Where it is on its way to: { from, to, start, ms, dip }
  let touched = false; // Whoever moved the globe has it: it stops swaying
  let wholeGlobeFrom = 4; // The height over the ground from which the whole globe shows
  let height = 1;

  const drawing = (now) => now - started < DRAW_MS;
  const altitude = () => wholeGlobeFrom / zoom;

  function followFlight(now) {
    const { from, to, start, ms, dip } = flight;
    const t = Math.min(1, (now - start) / ms);
    const mix = (key) => from[key] + (to[key] - from[key]) * easeInOut(t);
    center = { lng: mix('lng'), lat: mix('lat') };
    zoom = clamp(Math.exp(mix('log') - dip * Math.sin(Math.PI * easeInOut(t))), 0.8, MAX_ZOOM);
    if (t === 1) flight = null;
    onZoom(zoom);
  }

  function sway(now) {
    const t = now - started;
    zoom = ARRIVAL.zoom + (1 - ARRIVAL.zoom) * easeOut(Math.min(1, t / ARRIVAL.ms));
    if (drawing(now)) center = { ...home, lng: home.lng - 360 * (1 - easeOut(t / DRAW_MS)) };
    else center.lng = home.lng + SWAY.degrees * Math.sin(((t - DRAW_MS) / SWAY.periodMs) * 2 * Math.PI);
  }

  function aim() {
    const ground = toVector(center);
    const north = toVector({ lat: center.lat + 90, lng: center.lng });
    const lean = (smoothstep(LEAN.from, LEAN.to, Math.log(zoom)) * LEAN.degrees * Math.PI) / 180;
    view.position
      .copy(ground)
      .addScaledVector(ground, altitude() * Math.cos(lean))
      .addScaledVector(north, -altitude() * Math.sin(lean));
    view.up.copy(north);
    view.lookAt(ground);
    view.near = altitude() * 0.1;
    view.updateProjectionMatrix();
    view.updateMatrixWorld();
  }

  return {
    view,
    get center() {
      return center;
    },
    get zoom() {
      return zoom;
    },
    /** The picture's size in pixels. `aside` moves the globe to the left, by that share of the width. */
    resize(width, newHeight, aside) {
      height = newHeight;
      view.aspect = width / height;
      const tightest = Math.min(HALF_VIEW, Math.atan(Math.tan(HALF_VIEW) * view.aspect));
      wholeGlobeFrom = 1 / Math.sin(tightest * FILLS) - 1;
      if (aside) view.setViewOffset(width, height, width * aside, 0, width, height);
      else view.clearViewOffset();
    },
    /** How large a pixel is in the world, for each unit away from the camera. */
    pixel: () => (2 * Math.tan(HALF_VIEW)) / height,
    /** How far on the ground a pixel in the middle is, in degrees. */
    degreesPerPixel: () => ((2 * altitude() * Math.tan(HALF_VIEW)) / height) * (180 / Math.PI),
    /** Moves to where it should be now: in flight, turning while the trails are drawn, swaying, or where it was left. */
    update(now) {
      if (flight) followFlight(now);
      else if (!touched && !still) sway(now);
      aim();
    },
    /** How much of the trails shows by now, from 0 to 1. */
    drawn: (now) => (still ? 1 : Math.min(1, (now - started) / DRAW_MS)),
    isFlying: () => Boolean(flight),
    /** Someone took hold of it. */
    hold() {
      flight = null;
      touched = true;
      zoom = Math.max(zoom, 1);
    },
    turnBy(lng, lat) {
      center = { lng: center.lng + lng, lat: clamp(center.lat + lat, -MAX_LAT, MAX_LAT) };
    },
    zoomTo(to) {
      zoom = clamp(to, 1, MAX_ZOOM);
      onZoom(zoom);
    },
    /** Flies there. On a long way it rises in the middle, so both of its ends are seen. */
    fly(to, ms = 1400) {
      touched = true;
      const lng = center.lng + shortWay(to.lng - center.lng);
      const target = { lng, lat: clamp(to.lat, -MAX_LAT, MAX_LAT), log: Math.log(clamp(to.zoom, 1, MAX_ZOOM)) };
      const way = toVector(center).angleTo(toVector(target));
      const middle = (Math.log(zoom) + target.log) / 2;
      const dip = Math.max(0, middle - Math.log(Math.max(1, 1.4 / Math.max(way, 0.001))));
      const from = { ...center, log: Math.log(zoom) };
      flight = { from, to: target, start: performance.now(), ms: still ? 1 : ms, dip };
    },
  };
}

const sight = new Vector3();

/** Where { lat, lng } shows in a picture of this size: { x, y }, or null behind the globe. */
export function onScreen(view, place, { width, height }) {
  const ground = toVector(place);
  if (sight.copy(view.position).sub(ground).normalize().dot(ground) < 0.06) return null;
  const { x, y } = ground.project(view);
  return { x: ((x + 1) / 2) * width, y: ((1 - y) / 2) * height };
}
