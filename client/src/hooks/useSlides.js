import { useRef, useState } from 'react';

/**
 * Full-width slides in a row that scrolls sideways and snaps (swiping on touch screens), like a photo carousel.
 * Gives the row's ref and onScroll, which slide is showing, and goTo(i) to move to one.
 * RTL scrolls with a negative scrollLeft in some browsers, so positions use its size and the direction's sign.
 */
export function useSlides(count, start = 0) {
  const ref = useRef(null);
  const [index, setIndex] = useState(start);

  const onScroll = () => {
    const el = ref.current;
    if (!el.clientWidth) return; // hidden or not laid out: no slide to tell
    setIndex(Math.min(count - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth)));
  };

  const goTo = (i, behavior = 'smooth') => {
    const el = ref.current;
    if (!el || i < 0 || i >= count) return;
    const sign = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    el.scrollTo({ left: sign * i * el.clientWidth, behavior });
  };

  return { ref, index, onScroll, goTo };
}
