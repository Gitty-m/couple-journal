import { useEffect } from 'react';
import { useUnsaved } from './useUnsaved.js';

/**
 * While `active`, closing or reloading the page asks first, in the browser's own words: only for what a draft can't
 * keep (a recording that is still running, or not on the server yet).
 */
export function useLeaveWarning(active) {
  useUnsaved(active);
  useEffect(() => {
    if (!active) return undefined;
    const ask = (event) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [active]);
}
