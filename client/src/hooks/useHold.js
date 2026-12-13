import { useEffect, useRef } from 'react';

const HOLD_MS = 450;
/** A finger that moved more than this is scrolling, not holding. */
const MOVE_PX = 10;

/**
 * Handlers for a control that does one thing when pressed and another, `onHold`, when held down or right-clicked
 * (and with the keyboard's menu key). Releasing after a hold doesn't count as a press.
 */
export function useHold(onHold) {
  const timer = useRef(null);
  const start = useRef(null);
  const held = useRef(false);

  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);

  const hold = () => {
    cancel();
    // Holding a finger on Android is also a "contextmenu": both are one hold.
    if (held.current) return;
    held.current = true;
    onHold();
  };

  return {
    draggable: false, // Dragging a link would end the hold
    onPointerDown: (e) => {
      held.current = false;
      if (e.button !== 0) return;
      start.current = { x: e.clientX, y: e.clientY };
      cancel();
      timer.current = setTimeout(hold, HOLD_MS);
    },
    onPointerMove: (e) => {
      const { x, y } = start.current ?? { x: e.clientX, y: e.clientY };
      if (Math.hypot(e.clientX - x, e.clientY - y) > MOVE_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: (e) => {
      e.preventDefault();
      hold();
      // With a mouse or the keyboard nothing else is coming: the next press is a new one.
      if (e.nativeEvent.pointerType !== 'touch') held.current = false;
    },
    onClickCapture: (e) => {
      if (!held.current) return;
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}
