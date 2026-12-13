import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** How long a page may take to grow back to where the user was. */
const RESTORE_MS = 3000;

/**
 * Where the page is scrolled to, as people expect of a website: a new page opens at its top, and going back
 * returns to the same place. Going back waits for the content to load, unless the user scrolls meanwhile.
 * A change in the address of the same page (the calendar's `?date=`) moves nothing. Used once, in AppRouter.
 */
export function useScrollPosition() {
  const { key, pathname } = useLocation();
  const goingBack = useNavigationType() === 'POP';
  const positions = useRef(new Map());
  const current = useRef(null);

  useEffect(() => {
    // The browser restores too early, before there is anything to scroll.
    window.history.scrollRestoration = 'manual';
    const remember = () => positions.current.set(current.current, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, []);

  useLayoutEffect(() => {
    current.current = key;
  }, [key]);

  useLayoutEffect(() => {
    const target = (goingBack && positions.current.get(key)) || 0;
    window.scrollTo(0, target);
    if (window.scrollY >= target - 1) return undefined;

    const grown = new ResizeObserver(() => {
      window.scrollTo(0, target);
      if (window.scrollY >= target - 1) stop();
    });
    const timer = setTimeout(() => stop(), RESTORE_MS);
    const userMoves = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    function stop() {
      grown.disconnect();
      clearTimeout(timer);
      userMoves.forEach((type) => window.removeEventListener(type, stop));
    }
    userMoves.forEach((type) => window.addEventListener(type, stop, { passive: true }));
    grown.observe(document.body);
    return stop;
    // Only a move to another page counts; `key` also changes with the address of the same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
}
