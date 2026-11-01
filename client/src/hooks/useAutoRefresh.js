import { useEffect, useRef } from 'react';

/**
 * Calls `refresh` when the user comes back to the tab, and every `intervalMs` while
 * the tab is visible (pass null to skip the interval). Keeps shared content in sync
 * with what the partner changed elsewhere.
 */
export function useAutoRefresh(refresh, { intervalMs = null } = {}) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshRef.current();
    };
    document.addEventListener('visibilitychange', onVisible);

    const timer =
      intervalMs &&
      setInterval(() => {
        if (document.visibilityState === 'visible') refreshRef.current();
      }, intervalMs);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      if (timer) clearInterval(timer);
    };
  }, [intervalMs]);
}
