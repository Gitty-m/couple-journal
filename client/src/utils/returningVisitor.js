/** Remembers (per browser) that someone has signed in here, to show login instead of signup. */
const KEY = 'zugi:returning';

export function markSignedIn() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // Storage may be unavailable (private mode); this is only a convenience.
  }
}

export function hasSignedInBefore() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
