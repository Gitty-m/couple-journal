// Whether the server can be reached, as far as we know: every request reports here (http.js), and so does the browser.
let online = true;
const listeners = new Set();

export const connection = {
  isOnline: () => online,

  report(reached) {
    if (reached === online) return;
    online = reached;
    listeners.forEach((listener) => listener());
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

globalThis.window?.addEventListener('offline', () => connection.report(false));
globalThis.window?.addEventListener('online', () => connection.report(true));
