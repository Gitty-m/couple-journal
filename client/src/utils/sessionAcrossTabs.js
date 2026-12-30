/**
 * Tells the journal's other tabs and windows on this device who is signed in now, and hears what they tell. All of them
 * share one sign-in (the cookie), so a sign-out or another account in one of them is true in all at once. Only the
 * user's id travels, never anything of the journal. Where the browser has no BroadcastChannel, nothing is told, and the
 * other tabs learn it as before: at their next refresh, or when one returns to them.
 */
const NAME = 'zugi:session';

/**
 * One channel for this tab, to tell and to hear: a channel never hears its own messages, so a tab doesn't take its own
 * sign-in for another tab's.
 */
let channel = null;
const listeners = new Set();

function open() {
  if (!channel && typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(NAME);
    channel.onmessage = ({ data }) => {
      const userId = data?.userId;
      const deleted = data?.deleted === true;
      if (userId === null || typeof userId === 'string') listeners.forEach((listener) => listener(userId, { deleted }));
    };
  }
  return channel;
}

/** `userId`: who signed in here; null: whoever was signed in here signed out, or (`deleted`) deleted the account. */
export function announceSession(userId, { deleted = false } = {}) {
  open()?.postMessage({ userId: userId ?? null, deleted });
}

/** Calls `listener(userId, { deleted })` for what another tab announces. Returns a function that stops it. */
export function onSessionElsewhere(listener) {
  open();
  listeners.add(listener);
  return () => listeners.delete(listener);
}
