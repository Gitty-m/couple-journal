import { useCallback, useEffect, useMemo, useState } from 'react';
import { changed, failed, started, stateFor, succeeded } from './asyncState.js';

/**
 * Loads data with `loader`, and again whenever `key` or `version` changes.
 * - `key` (an array) says what the data is of, e.g. [currentSpace.id]. When it changes, the old data goes at once.
 * - `version` asks for fresh data of the same thing (`dataVersion`). What is shown stays until it arrives, and
 *   stays if it can't be reached (`stale`), so a dropped connection never empties the screen.
 * - `merge(shown, fresh)` combines a reload with what is shown, for lists that grow with "load more".
 * `error` is set only when there is nothing to show. `setData(update)` changes the shown data on the spot, and `reload`
 * asks again. <LoadStatus of={…}> shows what there is to say while it loads or when it fails.
 */
export function useAsyncData(loader, key = [], { version = 0, merge } = {}) {
  const [state, setState] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState((s) => started(s, key));
    loader().then(
      (data) => active && setState((s) => succeeded(s, key, data, merge)),
      (error) => active && setState((s) => failed(s, key, error)),
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...key, version, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const setData = useCallback((update) => setState((s) => changed(s, key, update)), key);

  const { data, loading, error, stale } = stateFor(state, key);
  return useMemo(
    () => ({ data, loading, error, stale, setData, reload }),
    [data, loading, error, stale, setData, reload],
  );
}
