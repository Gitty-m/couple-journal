import { http } from './http.js';

/**
 * Whether the server already has a newer version of the app than the one that is open. The page says which version it is
 * (<meta name="app-version">, written by the server), and the server says which one it would give now.
 */
const opened = globalThis.document?.querySelector('meta[name="app-version"]')?.content ?? null;

let state = { latest: opened, postponed: null };
const listeners = new Set();

function change(next) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export const appVersion = {
  opened,

  /** Asks the server. Answers whether there is a newer version, as far as can be known. */
  async check() {
    if (!opened) return false; // Development: there's nothing to update
    const { version } = await http.get('/version').catch(() => ({ version: null }));
    if (version && version !== state.latest) change({ latest: version });
    return this.isOutdated();
  },

  isOutdated: () => state.latest !== opened,

  /** There is a newer version, and nobody said "later" about it. */
  isOffered: () => state.latest !== opened && state.latest !== state.postponed,

  /** Says nothing more about this version until the app is opened again. */
  postpone: () => change({ postponed: state.latest }),

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
