import { geoDistance, geoOrthographic } from 'd3-geo';
import { clamp, createCamera } from './globeCamera.js';
import { createPainter } from './globePainter.js';
import { PIN_GAP_PX, placePins } from './globePins.js';
import { trailOf } from './journey.js';

const MARGIN_PX = 24;
/** How close a picked place is seen: enough to stand apart from the nearest other one, between these two. */
const PLACE_ZOOM = [6, 40];
/** Where it looks with no places at all. */
const ISRAEL = { lat: 31.7, lng: 35 };

/**
 * Draws a globe on `canvas` (globePainter.js), moves it (globeCamera.js) and keeps the pins over it (globePins.js;
 * `pins` has one element for each of the journey's places). Outside React, since it draws at every frame. Returns { resize, zoomBy, showAll, flyTo, destroy }.
 * `onZoom` hears every zoom. With `still` (reduced motion) nothing moves by itself.
 */
export function createGlobe(canvas, { journey, pins, still, onZoom }) {
  const context = canvas.getContext('2d');
  const projection = geoOrthographic().clipAngle(90).precision(0.1);
  const painter = createPainter(context, projection, ask);
  const trails = journey.hops.map(trailOf);
  const last = journey.hops.at(-1)?.to ?? journey.places[0] ?? ISRAEL;
  const home = { lng: last.lng, lat: clamp(last.lat - 8, -60, 60) };
  const camera = createCamera(home, { still, onZoom });

  let size = { width: 0, height: 0 };
  let frame = null;
  let visible = true;

  /** The whole globe's, before zooming. */
  const baseRadius = () => Math.min(size.width, size.height) / 2 - MARGIN_PX;

  function aim() {
    projection
      .rotate([-camera.center.lng, -camera.center.lat])
      .scale(baseRadius() * camera.zoom)
      .translate([size.width / 2, size.height / 2])
      .clipExtent([
        [0, 0],
        [size.width, size.height],
      ]);
  }

  function draw(now) {
    frame = null;
    if (!size.width) return;
    camera.update(now);
    aim();
    const dpr = window.devicePixelRatio || 1;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, size.width, size.height);
    painter.drawWorld(camera.zoom);
    painter.drawTrails(trails, camera.drawn(now));
    placePins(pins, journey.places, projection, size);
    if (visible && camera.isMoving(now)) ask();
  }

  function ask() {
    frame ??= requestAnimationFrame(draw);
  }

  function fly(to, ms) {
    camera.fly(to, ms);
    ask();
  }

  function zoomTo(place) {
    const others = journey.places.filter((other) => other !== place);
    const nearest = Math.min(...others.map((other) => geoDistance([place.lng, place.lat], [other.lng, other.lat])));
    return Math.max(camera.zoom, clamp((PIN_GAP_PX + 6) / (nearest * baseRadius()), ...PLACE_ZOOM));
  }

  const stopDragging = letDrag(canvas, {
    onStart: camera.hold,
    onMove(dx, dy) {
      const degrees = 180 / Math.PI / (baseRadius() * camera.zoom);
      camera.turnBy(-dx * degrees, dy * degrees);
      ask();
    },
  });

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
    zoomBy: (factor) => fly({ ...camera.center, zoom: camera.zoom * factor }, 400),
    showAll: () => fly({ ...home, zoom: 1 }),
    flyTo: (place, zoom = zoomTo(place)) => fly({ lng: place.lng, lat: place.lat, zoom }),
    destroy() {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      stopDragging();
    },
  };
}

/** Dragging over `element`: `onMove(dx, dy)` says how far since the last time. Returns how to stop listening. */
function letDrag(element, { onStart, onMove }) {
  let from = null;
  const listeners = {
    pointerdown(e) {
      if (e.button !== 0) return;
      from = { x: e.clientX, y: e.clientY };
      onStart();
      element.setPointerCapture(e.pointerId);
    },
    pointermove(e) {
      if (!from) return;
      onMove(e.clientX - from.x, e.clientY - from.y);
      from = { x: e.clientX, y: e.clientY };
    },
    pointerup() {
      from = null;
    },
    pointercancel() {
      from = null;
    },
  };
  for (const [type, listener] of Object.entries(listeners)) element.addEventListener(type, listener);
  return () => {
    for (const [type, listener] of Object.entries(listeners)) element.removeEventListener(type, listener);
  };
}
