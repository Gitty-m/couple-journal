import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import worldData from 'world-atlas/countries-110m.json';
import { trailOf } from './journey.js';

const COLORS = {
  sea: ['#eef4fb', '#c5d8ec'],
  land: '#fffaf3',
  border: '#e2cfbf',
  grid: 'rgb(255 255 255 / .55)',
  trails: ['#c8406c', '#7153c4', '#d98324', '#17806f'],
  plane: '#2a1f27',
};
const MARGIN_PX = 24;
export const MAX_ZOOM = 60;
/** From this zoom a coast drawn for a whole globe is too coarse, and the finer one is fetched. */
const FINE_FROM_ZOOM = 4;
/** Pins nearer than this join into one with a count. */
const PIN_GAP_PX = 40;
/** How close a picked place is seen: enough to stand apart from the nearest other one, between these two. */
const PLACE_ZOOM = [6, 40];
/** How long the trails take to be drawn, all together. */
const DRAW_MS = 6500;
/** While the trails are drawn the globe turns once; then it sways around the last place. */
const SWAY = { degrees: 14, periodMs: 16_000 };

const toLand = (data) => ({
  land: feature(data, data.objects.land),
  borders: mesh(data, data.objects.countries, (a, b) => a !== b),
});
const coarse = toLand(worldData);

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Draws a globe on `canvas` and keeps the pins (`pins`: one element for each of the journey's places) over it. Outside
 * React, since it draws at every frame. Returns { resize, zoomBy, showAll, flyTo, destroy }.
 * `onZoom` hears every zoom. With `still` (reduced motion) nothing moves by itself.
 */
export function createGlobe(canvas, { journey, pins, still, onZoom }) {
  const context = canvas.getContext('2d');
  const projection = geoOrthographic().clipAngle(90).precision(0.1);
  const path = geoPath(projection, context);
  const grid = geoGraticule10();
  const trails = journey.hops.map(trailOf);
  const last = journey.hops.at(-1)?.to ?? journey.places[0] ?? { lat: 31.7, lng: 35 };
  const home = { lng: last.lng, lat: clamp(last.lat - 8, -60, 60) };

  let size = { width: 0, height: 0 };
  let center = { ...home };
  let zoom = 1;
  let fine = null;
  let flight = null; // Where the globe is on its way to: { from, to, start, ms }
  let drag = null;
  let touched = false; // Whoever moved the globe has it: it stops swaying
  let frame = null;
  let visible = true;
  const started = performance.now();

  const radius = () => (Math.min(size.width, size.height) / 2 - MARGIN_PX) * zoom;

  function setZoom(value) {
    zoom = clamp(value, 1, MAX_ZOOM);
    if (zoom >= FINE_FROM_ZOOM && !fine) {
      fine = coarse;
      import('world-atlas/countries-50m.json').then(
        (data) => {
          fine = toLand(data.default);
          ask();
        },
        () => {},
      ); // The coarse one stays
    }
    onZoom(zoom);
  }

  /** Where the globe looks now: in flight, turning while it draws, swaying, or where it was left. */
  function look(now) {
    if (flight) {
      const t = Math.min(1, (now - flight.start) / flight.ms);
      const k = easeInOut(t);
      const mix = (key) => flight.from[key] + (flight.to[key] - flight.from[key]) * k;
      center = { lng: mix('lng'), lat: mix('lat') };
      setZoom(Math.exp(mix('log')));
      if (t === 1) flight = null;
      return;
    }
    if (touched || still) return;
    const t = now - started;
    if (t < DRAW_MS) center = { ...home, lng: home.lng - 360 * (1 - easeInOut(t / DRAW_MS)) };
    else center.lng = home.lng + SWAY.degrees * Math.sin(((t - DRAW_MS) / SWAY.periodMs) * 2 * Math.PI);
  }

  function drawWorld() {
    const [x, y] = [size.width / 2, size.height / 2];
    const r = radius();
    const sea = context.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    COLORS.sea.forEach((color, i) => sea.addColorStop(i, color));
    const fill = (shape, style) => {
      context.beginPath();
      path(shape);
      context.fillStyle = style;
      context.fill();
    };
    const line = (shape, style, width) => {
      context.beginPath();
      path(shape);
      context.strokeStyle = style;
      context.lineWidth = width;
      context.stroke();
    };
    context.save();
    context.shadowColor = 'rgb(60 38 50 / .22)';
    context.shadowBlur = 28;
    context.shadowOffsetY = 12;
    fill({ type: 'Sphere' }, sea);
    context.restore();
    if (zoom < FINE_FROM_ZOOM) line(grid, COLORS.grid, 0.7);
    const { land, borders } = (zoom >= FINE_FROM_ZOOM && fine) || coarse;
    fill(land, COLORS.land);
    line(land, COLORS.border, 0.8);
    line(borders, COLORS.border, 0.6);
  }

  /** The trails up to now, oldest first, and a plane at the head of the one being drawn. */
  function drawTrails(now) {
    const share = still ? 1 : Math.min(1, (now - started) / DRAW_MS);
    const done = share * trails.length;
    trails.slice(0, Math.ceil(done)).forEach((trail, i) => {
      const part = Math.min(1, done - i);
      const points = part < 1 && trail.length > 2 ? trail.slice(0, Math.max(2, Math.ceil(part * trail.length))) : trail;
      context.beginPath();
      path({ type: 'LineString', coordinates: points });
      context.strokeStyle = COLORS.trails[i % COLORS.trails.length];
      context.globalAlpha = 0.72;
      context.lineWidth = 1.7;
      context.stroke();
      context.globalAlpha = 1;
      if (part < 1) drawPlane(points);
    });
  }

  function drawPlane(points) {
    const [from, to] = points.slice(-2);
    if (geoDistance(to, [center.lng, center.lat]) > Math.PI / 2) return; // Behind the globe
    const [a, b] = [projection(from), projection(to)];
    context.save();
    context.translate(...b);
    context.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    context.fillStyle = COLORS.plane;
    context.fill(
      new Path2D('M11 0 8-1.6H3.4L-1.6-9h-2.2l2 7.4h-4.4L-8.2-4h-1.6l.9 4-.9 4h1.6l2-2.4h4.4l-2 7.4h2.2l5-7.4H8z'),
    );
    context.restore();
  }

  /** Pins stand on their places, on the near side only. Those that would cover each other become one, with a count. */
  function placePins() {
    const shown = [];
    const look = [center.lng, center.lat];
    journey.places.forEach((place, i) => {
      const pin = pins[i];
      const point = [place.lng, place.lat];
      const [x, y] = projection(point) ?? [];
      const inside = x > 0 && y > 0 && x < size.width && y < size.height;
      const near = inside && geoDistance(point, look) < Math.PI / 2 - 0.05;
      const over = near && shown.find((s) => Math.hypot(s.x - x, s.y - y) < PIN_GAP_PX);
      if (over) over.count += place.memories.length;
      else if (near) shown.push({ pin, x, y, count: place.memories.length });
      pin.hidden = !near || Boolean(over);
    });
    for (const { pin, x, y, count } of shown) {
      pin.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      pin.dataset.count = count > 1 ? count : '';
    }
  }

  function draw(now) {
    frame = null;
    if (!size.width) return;
    look(now);
    projection
      .rotate([-center.lng, -center.lat])
      .scale(radius())
      .translate([size.width / 2, size.height / 2])
      .clipExtent([
        [0, 0],
        [size.width, size.height],
      ]);
    const dpr = window.devicePixelRatio || 1;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, size.width, size.height);
    drawWorld();
    drawTrails(now);
    placePins();
    const moving = flight || (!still && (!touched || now - started < DRAW_MS));
    if (moving && visible) ask();
  }

  function ask() {
    frame ??= requestAnimationFrame(draw);
  }

  function zoomTo(place) {
    const others = journey.places.filter((other) => other !== place);
    const nearest = Math.min(...others.map((other) => geoDistance([place.lng, place.lat], [other.lng, other.lat])));
    return Math.max(zoom, clamp((PIN_GAP_PX + 6) / (nearest * (radius() / zoom)), ...PLACE_ZOOM));
  }

  function fly(to, ms = 900) {
    touched = true;
    // The short way round
    const lng = center.lng + ((((to.lng - center.lng) % 360) + 540) % 360) - 180;
    const target = { lng, lat: clamp(to.lat, -80, 80), log: Math.log(clamp(to.zoom, 1, MAX_ZOOM)) };
    flight = { from: { ...center, log: Math.log(zoom) }, to: target, start: performance.now(), ms: still ? 1 : ms };
    ask();
  }

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY };
    flight = null;
    touched = true;
    canvas.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!drag) return;
    const degrees = 180 / Math.PI / radius();
    center = {
      lng: center.lng - (e.clientX - drag.x) * degrees,
      lat: clamp(center.lat + (e.clientY - drag.y) * degrees, -80, 80),
    };
    drag = { x: e.clientX, y: e.clientY };
    ask();
  };
  const onPointerEnd = () => {
    drag = null;
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);

  // Out of sight it rests.
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) ask();
  });
  watcher.observe(canvas);

  return {
    resize(width, height) {
      const dpr = window.devicePixelRatio || 1;
      size = { width, height };
      Object.assign(canvas, { width: Math.round(width * dpr), height: Math.round(height * dpr) });
      cancelAnimationFrame(frame);
      draw(performance.now()); // At once: a resized canvas is empty
    },
    zoomBy: (factor) => fly({ ...center, zoom: zoom * factor }, 400),
    showAll: () => fly({ ...home, zoom: 1 }),
    flyTo: (place, to = zoomTo(place)) => fly({ lng: place.lng, lat: place.lat, zoom: to }),
    destroy() {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerEnd);
      canvas.removeEventListener('pointercancel', onPointerEnd);
    },
  };
}
