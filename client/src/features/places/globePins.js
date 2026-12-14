import { onScreen } from './globeCamera.js';

/** Pins nearer than this join into one with a count. */
export const PIN_GAP_PX = 44;

/**
 * Stands the pins (one element for each place) on their places, on the near side only. Those that would cover each other
 * become one, with a count. `only`: the places to show, when it isn't all of them.
 */
export function placePins(pins, places, view, size, only) {
  const shown = [];
  places.forEach((place, i) => {
    const pin = pins[i];
    const spot = (!only || only.includes(place)) && onScreen(view, place, size);
    const isIn = spot && spot.x > 0 && spot.y > 0 && spot.x < size.width && spot.y < size.height;
    const over = isIn && shown.find((s) => Math.hypot(s.x - spot.x, s.y - spot.y) < PIN_GAP_PX);
    if (over) over.count += place.memories.length;
    else if (isIn) shown.push({ pin, ...spot, count: place.memories.length });
    pin.hidden = !isIn || Boolean(over);
  });
  for (const { pin, x, y, count } of shown) {
    pin.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    pin.dataset.count = count > 1 ? count : '';
  }
}
