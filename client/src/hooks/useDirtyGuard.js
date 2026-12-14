import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useUnsaved } from './useUnsaved.js';

/** How a form tells the <Modal> around it whether it holds something unsaved, and what to do when the user leaves it. */
export const DirtyContext = createContext(null);

/** What the Modal knows without a form: nothing to ask about, and nothing to do. */
export const CLEAN = Object.freeze({ dirty: false, leave: () => {} });

/**
 * While `dirty`, closing the dialog this form is in asks first, and an update of the app waits (so forms that aren't in a
 * dialog call it too). Saving isn't affected. `onLeave` runs when the user closes
 * it, and not when the form goes for any other reason (a reload, a session that ended).
 */
export function useDirtyGuard(dirty, onLeave) {
  const report = useContext(DirtyContext);
  const leave = useRef(onLeave);
  leave.current = onLeave;
  useUnsaved(dirty);
  useEffect(() => {
    report?.({ dirty, leave: () => leave.current?.() });
    return () => report?.(CLEAN);
  }, [report, dirty]);
}

/** Whether `value` (plain data) is different from what it was at first. */
export function useChanged(value) {
  const now = JSON.stringify(value);
  const [first] = useState(now);
  return now !== first;
}
