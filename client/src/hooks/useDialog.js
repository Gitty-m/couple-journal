import { useLayoutEffect, useRef } from 'react';

/** Open dialogs, innermost last: keys belong to the top one, and the page scrolls again when all are closed. */
const layers = [];

/**
 * Opens the <dialog> that gets the returned ref, over everything, for as long as the component is there. The browser
 * keeps the focus inside it, leaves the page behind out of reach, and gives the focus back at the end.
 * Escape (or Android's back gesture) calls `onClose` for the top dialog only. `onKeyDown` gets the other keys while
 * it's on top. The focus starts on the element with `data-autofocus`, if there is one.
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
    return () => {
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('close', onClosed);
      document.removeEventListener('keydown', onKey);
      layers.splice(layers.indexOf(dialog), 1);
      if (layers.length === 0) document.body.style.overflow = '';
      dialog.close();
    };
  }, []);

  return ref;
}
