// Whether something on this page would be lost if it reloaded now: what is being written, or an upload on its way.
const holders = new Set();
const listeners = new Set();
const tell = () => listeners.forEach((listener) => listener());

export const unsaved = {
  any: () => holders.size > 0,

  /** From now until the function it answers is called. */
  hold() {
    const holder = {};
    holders.add(holder);
    tell();
    return () => {
      holders.delete(holder);
      tell();
    };
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
