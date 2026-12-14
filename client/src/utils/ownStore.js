/**
 * What is kept on this device for one person only: drafts, and how far an import went. Each value is under the user's own
 * id, so someone else who signs in here never gets it, and signing out erases it all. A browser may refuse to store
 * (a private window, no room left): `write` then answers false, and whoever calls it says so.
 */
const PREFIX = 'zugi_own:';
const nameOf = (userId, name) => `${PREFIX}${userId}:${name}`;

const ownKeys = (start) => Object.keys(localStorage).filter((key) => key.startsWith(start));

export const ownStore = {
  read(userId, name) {
    try {
      return JSON.parse(localStorage.getItem(nameOf(userId, name)));
    } catch {
      return null;
    }
  },

  write(userId, name, value) {
    try {
      localStorage.setItem(nameOf(userId, name), JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },

  remove(userId, name) {
    try {
      localStorage.removeItem(nameOf(userId, name));
    } catch {
      // Nothing could have been stored either
    }
  },

  /** Everything this user kept here. */
  clear(userId) {
    try {
      for (const key of ownKeys(nameOf(userId, ''))) localStorage.removeItem(key);
    } catch {
      // Nothing could have been stored either
    }
  },
};
