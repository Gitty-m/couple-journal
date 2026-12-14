/**
 * The last unexpected error since the page opened: the id the server gave it, or for one of the app's own, what kind it
 * was and where in the code. Never its message, which may quote what someone wrote. Whoever writes about a problem is
 * shown it, and may leave it out.
 */
let last = null;

export const lastError = {
  get: () => last,
  remember(id) {
    last = id;
  },

  /** "TypeError index-abc.js:3:120", as every browser's stack says it. */
  placeOf(error) {
    const place = /([\w.-]+\.jsx?)(?:\?[^:]*)?:(\d+):(\d+)/.exec(error?.stack ?? '');
    return [error?.name ?? 'Error', place && place.slice(1).join(':')].filter(Boolean).join(' ');
  },
};
