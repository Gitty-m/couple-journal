import { LinearSRGBColorSpace, Scene, WebGLRenderer } from 'three';
import { clamp, sunOver, toVector } from './earthMath.js';
import { createCamera } from './globeCamera.js';
import { createEarth } from './globeEarth.js';
import { PIN_GAP_PX, placePins } from './globePins.js';
import { createSky } from './globeSky.js';
import { letTouch } from './globeTouch.js';
import { createTrails } from './globeTrails.js';

const DEGREES = 180 / Math.PI;
/** How close a picked place is seen: enough to stand apart from the nearest other one, between these two. */
const PLACE_ZOOM = [7, 34];
/** How close a hop of the tour ends: both its ends are seen, between these two. */
const TOUR_ZOOM = [2.2, 26];
/** Where it looks with no places at all. */
const ISRAEL = { lat: 31.7, lng: 35 };
/** A picture that takes longer than this to draw is drawn with fewer pixels, down to the least. */
const SLOW_FRAME_MS = 42;
const SLOW_FRAMES = 12;
const LEAST_PIXEL_RATIO = 0.5;
/** When even that is slow, or there is no graphics card, it rests between one picture and the next. */
const WEAK_REST_MS = 120;
/** On a narrow screen the trails and the plane are finer. */
const NARROW = { upToPx: 600, share: 0.72 };

/** Whether the processor draws in place of a graphics card: the names of the programs that do it. */
function drawsWithoutCard() {
  const context = document.createElement('canvas').getContext('webgl2');
  const info = context?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? context.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|software|basic render/i.test(name);
}

/**
 * The Earth with the couple's journey on it, drawn on `canvas` with WebGL: seen through globeCamera.js, with the planet
 * (globeEarth.js), space (globeSky.js), the trails (globeTrails.js) and the pins over it (globePins.js; `pins` has one
 * element for each of the journey's places). Outside React, since it draws at every frame. `onZoom` hears every zoom.
 * With `still` (reduced motion) nothing moves by itself. Throws when the browser has no WebGL.
 */
export function createGlobe(canvas, { journey, pins, still, onZoom }) {
  let isWeak = drawsWithoutCard();
  const renderer = new WebGLRenderer({ canvas, antialias: !isWeak, powerPreference: 'high-performance' });
  renderer.outputColorSpace = LinearSRGBColorSpace; // The shaders work in the screen's own colors
  const last = journey.hops.at(-1)?.to ?? journey.places[0] ?? ISRAEL;
  const home = { lng: last.lng, lat: clamp(last.lat - 10, -60, 60) };
  const camera = createCamera(home, { still, onZoom });
  const sun = toVector(sunOver(new Date()));
  const earth = createEarth({
    sun,
    fine:
      !isWeak && renderer.capabilities.maxTextureSize >= 8192 && Math.min(window.innerWidth, window.innerHeight) >= 700,
    sharpness: isWeak ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    onLoad: ask,
  });
  const sky = createSky(sun);
  const trails = createTrails(journey.hops);
  const scene = new Scene().add(sky.object, earth.object, trails.object);

  let size = { width: 0, height: 0 };
  let pixelRatio = isWeak ? LEAST_PIXEL_RATIO : Math.min(window.devicePixelRatio || 1, 2);
  let frame = null;
  let rest = null;
  let drawnAt = 0;
  let slowFrames = 0;
  let visible = true;
  /** On a tour, the two ends of the hop: only their pins show, so the plane is seen. */
  let hopEnds = null;

  function draw(now) {
    frame = null;
    if (!size.width) return;
    camera.update(now);
    const { view, zoom } = camera;
    earth.update(now, zoom);
    sky.update(view, zoom, pixelRatio);
    const pixel = camera.pixel() * (size.width <= NARROW.upToPx ? NARROW.share : 1);
    trails.update(now, { drawn: camera.drawn(now), zoom, view, pixel });
    renderer.render(scene, view);
    placePins(pins, journey.places, view, size, hopEnds);
    keepPace(now);
    if (visible && (!still || camera.isFlying() || earth.isFading())) askNext();
  }

  /** On a weak computer a softer picture that moves is better than a sharp one that jumps. */
  function keepPace(now) {
    const took = now - drawnAt;
    drawnAt = now;
    if (took > 1000) return; // It rested
    slowFrames = took > SLOW_FRAME_MS ? slowFrames + 1 : 0;
    if (slowFrames < SLOW_FRAMES || isWeak) return;
    slowFrames = 0;
    isWeak = pixelRatio <= LEAST_PIXEL_RATIO;
    pixelRatio = Math.max(LEAST_PIXEL_RATIO, pixelRatio * 0.7);
    renderer.setPixelRatio(pixelRatio);
  }

  function ask() {
    frame ??= requestAnimationFrame(draw);
  }

  /** The next picture of something that moves. */
  function askNext() {
    if (!isWeak) return ask();
    clearTimeout(rest);
    rest = setTimeout(ask, WEAK_REST_MS);
  }

  function endTour() {
    trails.stopRide();
    hopEnds = null;
  }

  function fly(to, ms) {
    endTour();
    camera.fly(to, ms);
    ask();
  }

  function zoomTo(place) {
    const others = journey.places.filter((other) => other !== place);
    const nearest = Math.min(...others.map((other) => toVector(other).angleTo(toVector(place)))) * DEGREES;
    const apart = ((PIN_GAP_PX + 8) * camera.degreesPerPixel() * camera.zoom) / nearest;
    return Math.max(camera.zoom, clamp(apart, ...PLACE_ZOOM));
  }

  const stopTouch = letTouch(canvas, {
    onStart() {
      endTour();
      camera.hold();
    },
    onMove(dx, dy) {
      const degrees = camera.degreesPerPixel();
      camera.turnBy((-dx * degrees) / Math.cos(camera.center.lat / DEGREES), dy * degrees);
      ask();
    },
    onPinch(factor) {
      camera.zoomTo(camera.zoom * factor);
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
    /** `aside`: the share of the width the globe moves by, to leave room for words beside it. */
    resize(width, height, aside = 0) {
      size = { width, height };
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      camera.resize(width, height, aside);
      cancelAnimationFrame(frame);
      draw(performance.now()); // At once: a resized canvas is empty
    },
    zoomBy: (factor) => fly({ ...camera.center, zoom: camera.zoom * factor }, 500),
    showAll: () => fly({ ...home, zoom: 1 }),
    flyTo: (place, zoom = zoomTo(place)) => fly({ lng: place.lng, lat: place.lat, zoom }),
    /** Hop number `index` of the tour: the plane flies it, and we fly along. */
    flyHop(index, ms) {
      const { from, to } = journey.hops[index];
      const way = toVector(from).angleTo(toVector(to));
      fly({ lng: to.lng, lat: to.lat, zoom: clamp(0.45 / way, ...TOUR_ZOOM) }, ms);
      trails.ride(index, ms);
      hopEnds = journey.places.filter(({ memories }) => [from, to].some((end) => memories.includes(end.memory)));
    },
    destroy() {
      clearTimeout(rest);
      cancelAnimationFrame(frame);
      watcher.disconnect();
      stopTouch();
      for (const part of [earth, sky, trails, renderer]) part.dispose();
    },
  };
}
