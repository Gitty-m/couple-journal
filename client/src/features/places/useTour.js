import { useEffect, useState } from 'react';

/** A far hop takes longer to fly than a near one; then we stay a little, to look at where we landed. */
const FLIGHT_MS = { near: 2200, far: 3800 };
const FAR_KM = 900;
const STAY_MS = 1700;

/**
 * The tour: flies through the couple's hops in the order they happened. `index` is the hop it's on, or null when there's
 * no tour. `globe` is the ref of the Globe that flies.
 */
export function useTour(globe, hops) {
  const [index, setIndex] = useState(null);

  useEffect(() => {
    if (index === null) return undefined;
    const ms = hops[index].km > FAR_KM ? FLIGHT_MS.far : FLIGHT_MS.near;
    globe.current.flyHop(index, ms);
    const next = setTimeout(() => {
      if (index + 1 < hops.length) return setIndex(index + 1);
      setIndex(null);
      globe.current.showAll();
    }, ms + STAY_MS);
    return () => clearTimeout(next);
  }, [globe, hops, index]);

  return { index, start: () => setIndex(0), stop: () => setIndex(null) };
}
