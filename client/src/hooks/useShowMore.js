import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

/** How many items each history entry has shown, so going Back returns to as many as there were (and to the place). */
const shownByEntry = new Map();

/**
 * A long list shown a part at a time: `step` items, and the next part when the end comes near on screen (or on the
 * button that `more` is for, by keyboard). A page of 1,500 memories then builds 40 cards, not all of them.
 */
export function useShowMore(list, step = 40) {
  const { key } = useLocation();
  const [count, setCount] = useState(() => shownByEntry.get(key) ?? step);
  const end = useRef(null);
  const hasMore = Boolean(list && list.length > count);

  useEffect(() => {
    shownByEntry.set(key, count);
  }, [key, count]);

  useEffect(() => {
    if (!hasMore || !end.current || typeof IntersectionObserver === 'undefined') return undefined;
    const near = new IntersectionObserver(([entry]) => entry.isIntersecting && setCount((shown) => shown + step), {
      rootMargin: '800px 0px',
    });
    near.observe(end.current);
    return () => near.disconnect();
  }, [hasMore, step, count]);

  return {
    visible: list ? list.slice(0, count) : list,
    hasMore,
    left: list ? Math.max(0, list.length - count) : 0,
    more: () => setCount((shown) => shown + step),
    end,
  };
}
