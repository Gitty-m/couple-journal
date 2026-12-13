// What useAsyncData shows at each step, as plain functions. `key` says what the data is of (e.g. which journal).

const sameKey = (a, b) => a.length === b.length && a.every((value, i) => Object.is(value, b[i]));

/** Nothing loaded yet for this key. */
const empty = (key) => ({ key, data: null, loading: true, error: null, stale: false });

/** The state to show for `key`: never the data of another one, not even while the right one loads. */
export const stateFor = (state, key) => (state && sameKey(state.key, key) ? state : empty(key));

export const started = (state, key) => ({ ...stateFor(state, key), loading: true });

export const succeeded = (state, key, data, merge) => {
  const shown = stateFor(state, key).data;
  return { key, data: merge && shown ? merge(shown, data) : data, loading: false, error: null, stale: false };
};

/** The server didn't answer, or broke: that says nothing about the data already shown. */
const isTemporary = (error) => !error.status || error.status >= 500 || error.status === 429;

/**
 * A reload that failed keeps what is on screen, marked stale. Only a clear answer takes it away, such as "not
 * found" for a journal that was disconnected or a memory that became private.
 */
export const failed = (state, key, error) => {
  const shown = stateFor(state, key).data;
  return shown !== null && isTemporary(error)
    ? { key, data: shown, loading: false, error: null, stale: true }
    : { key, data: null, loading: false, error, stale: false };
};

/** A change made on the spot (e.g. "load more"), dropped if the screen has moved on to something else. */
export const changed = (state, key, update) =>
  state && sameKey(state.key, key) && state.data !== null ? { ...state, data: update(state.data) } : state;
