import { useLayoutEffect, useRef } from 'react';
import { leave } from '../features/motion/leave.js';
import { openInHistory, whileCovered } from './dialogHistory.js';

/** The least a phone's keyboard takes, in pixels. Less than that is the browser's own bars coming and going. */
const KEYBOARD = 120;

/**
 * A phone's keyboard covers the bottom of the page without making it smaller, and the button that saves is there. While
 * it's open the dialog takes only what is left above it, so all of it can be scrolled to. Returns how to stop.
 */
function keepAboveKeyboard(dialog) {
  const seen = window.visualViewport;
  if (!seen) return () => {};
  const fit = () => {
    const wasOpen = dialog.style.height !== '';
    const isOpen = seen.scale === 1 && window.innerHeight - seen.height > KEYBOARD; // A page that was zoomed isn't one
    dialog.style.height = isOpen ? `${seen.height}px` : '';
    dialog.style.top = isOpen ? `${seen.offsetTop}px` : '';
    if (isOpen && !wasOpen && dialog.contains(document.activeElement))
      document.activeElement.scrollIntoView({ block: 'nearest' });
  };
  seen.addEventListener('resize', fit);
  seen.addEventListener('scroll', fit);
  return () => {
    seen.removeEventListener('resize', fit);
    seen.removeEventListener('scroll', fit);
  };
}

/** Open dialogs, innermost last: keys belong to the top one, and the page scrolls again when all are closed. */
const layers = [];

// "Back" doesn't open the lock, and closes nothing under it
whileCovered(() => layers.some((layer) => 'cover' in layer.dataset));

/** What covers everything (the lock) stays on top of a dialog that opens under it, as when a save it waited for ends. */
function raiseCover(opened) {
  const cover = layers.find((layer) => layer !== opened && 'cover' in layer.dataset);
  if (!cover) return;
  cover.close();
  cover.showModal();
}

/**
 * Opens the <dialog> that gets the returned ref, over everything, for as long as the component is there. The browser
 * keeps the focus inside it, leaves the page behind out of reach, and gives the focus back at the end.
 * Escape (or "back", dialogHistory.js) calls `onClose` for the top dialog only. `onKeyDown` gets the other keys while
 * it's on top. The focus starts on the element with `data-autofocus`, if there is one. A dialog with `data-cover` stays
 * over any other.
 */
export function useDialog(onClose, { onKeyDown } = {}) {
  const ref = useRef(null);
  const latest = useRef(null);
  latest.current = { onClose, onKeyDown };

  // A layout effect: its cleanup runs while the dialog is still on the page, as giving the focus back needs.
  useLayoutEffect(() => {
    const dialog = ref.current;
    const open = () => {
      dialog.showModal();
      dialog.querySelector('[data-autofocus]')?.focus();
      raiseCover(dialog);
    };
    const onCancel = (e) => {
      // Leaving the file picker without choosing sends a "cancel" too, from inside the dialog.
      if (e.target !== dialog) return;
      e.preventDefault();
      latest.current.onClose();
    };
    // Browsers may close it without asking (Chrome, on a second Escape in a row). Whether it closes is up to onClose.
    const onClosed = () => {
      if (dialog.open) return;
      open();
      latest.current.onClose();
    };
    const onKey = (e) => layers.at(-1) === dialog && latest.current.onKeyDown?.(e);

    open();
    layers.push(dialog);
    document.body.style.overflow = 'hidden';
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('close', onClosed);
    document.addEventListener('keydown', onKey);
    const stopFitting = keepAboveKeyboard(dialog);
    const leaveHistory = 'cover' in dialog.dataset ? () => {} : openInHistory(() => latest.current.onClose());
    return () => {
      leaveHistory();
      stopFitting();
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('close', onClosed);
      document.removeEventListener('keydown', onKey);
      layers.splice(layers.indexOf(dialog), 1);
      if (layers.length === 0) document.body.style.overflow = '';
      leave(dialog);
      dialog.close();
    };
  }, []);

  return ref;
}
