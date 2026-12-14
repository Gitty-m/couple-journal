const distance = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Dragging and pinching over `element`: `onMove(dx, dy)` says how far since the last time, and `onPinch(factor)` how much
 * further apart two fingers are. Returns how to stop listening.
 */
export function letTouch(element, { onStart, onMove, onPinch }) {
  const fingers = new Map();
  const point = (e) => ({ x: e.clientX, y: e.clientY });
  const lift = (e) => fingers.delete(e.pointerId);
  const listeners = {
    pointerdown(e) {
      if (e.button !== 0) return;
      fingers.set(e.pointerId, point(e));
      onStart();
      element.setPointerCapture(e.pointerId);
    },
    pointermove(e) {
      const from = fingers.get(e.pointerId);
      if (!from) return;
      const before = fingers.size === 2 && distance([...fingers.values()]);
      fingers.set(e.pointerId, point(e));
      if (before) onPinch(distance([...fingers.values()]) / before);
      else onMove(e.clientX - from.x, e.clientY - from.y);
    },
    pointerup: lift,
    pointercancel: lift,
  };
  for (const [type, listener] of Object.entries(listeners)) element.addEventListener(type, listener);
  return () => {
    for (const [type, listener] of Object.entries(listeners)) element.removeEventListener(type, listener);
  };
}
