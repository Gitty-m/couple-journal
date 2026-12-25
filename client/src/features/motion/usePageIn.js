import { useLayoutEffect, useRef } from 'react';

/**
 * Each new page arrives (motion.css, `page-in`): the class is set again whenever the address's page changes, or the
 * element that holds pages first appears, so the animation starts over without building the page anew. Returns the
 * ref for that element.
 */
export function usePageIn(pathname) {
  const ref = useRef(null);
  const played = useRef({ holder: null, pathname: null });
  // After every render, and cheap: it only does something for a new page or a new holder
  useLayoutEffect(() => {
    const holder = ref.current;
    if (!holder || (played.current.holder === holder && played.current.pathname === pathname)) return;
    played.current = { holder, pathname };
    holder.classList.remove('page-in');
    void holder.offsetWidth; // the browser forgets the last run, so the next one plays
    holder.classList.add('page-in');
  });
  return ref;
}
