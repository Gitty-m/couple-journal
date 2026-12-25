import { useLayoutEffect, useRef } from 'react';

/** With a slow connection, what is on the screen is better than no answer. */
const PATIENCE_MS = 4000;

/**
 * `fresh()` resolves to `value` as it is once nothing is being read again (`isRefreshing`): at once when nothing is, or after
 * `PATIENCE_MS` whatever it is then.
 */
export function useFresh(value, isRefreshing) {
  const latest = useRef(value);
  const isWaiting = useRef(isRefreshing);
  const waiting = useRef([]);

  useLayoutEffect(() => {
    latest.current = value;
    isWaiting.current = isRefreshing;
    if (!isRefreshing) waiting.current.splice(0).forEach((resolve) => resolve());
  });

  return async function fresh() {
    if (isWaiting.current)
      await new Promise((resolve) => {
        waiting.current.push(resolve);
        setTimeout(resolve, PATIENCE_MS);
      });
    return latest.current;
  };
}
