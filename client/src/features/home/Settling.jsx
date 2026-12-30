import { useEffect, useState } from 'react';

/** The longest a page waits for a part before it shows what it has: a slow one then comes in later. */
const SETTLE_MS = 1500;

/**
 * A mark, unseen, that the part it stands in for is still loading for the first time. A page that has such parts waits
 * for all of them before it shows what they would push about, so nothing jumps under a finger as each part arrives
 * (styles/home.css: the home page, and what comes after a memory's comments). After SETTLE_MS from when it came, it
 * marks nothing any more. `of` is what useAsyncData gives. A reload of what is already shown is not a first load.
 */
export default function Settling({ of }) {
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsLate(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  return !isLate && of.loading && of.data === null ? <span data-settling hidden /> : null;
}
