import { isFacing } from './globePainter.js';

/** Pins nearer than this join into one with a count. */
export const PIN_GAP_PX = 40;
/** A pin this near the edge of the globe (in radians) is hidden already. */
const EDGE = 0.05;

/**
 * Stands the pins (one element for each place) on their places, on the near side only. Those that would cover each other
 * become one, with a count.
 */
export function placePins(pins, places, projection, size) {
  const shown = [];
  places.forEach((place, i) => {
    const pin = pins[i];
    const point = [place.lng, place.lat];
    const [x, y] = projection(point) ?? [];
    const inside = x > 0 && y > 0 && x < size.width && y < size.height;
    const near = inside && isFacing(projection, point, EDGE);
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
