import { ownStore } from './ownStore.js';

/** Drafts of memories (memoryDrafts), and small forms (useKept). They are offered for this long. */
const KINDS = ['draft:', 'kept:'];
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Whether this user has something written on this device that isn't in the journal yet. Signing out erases it. */
export function hasUnsavedHere(userId) {
  return KINDS.flatMap((kind) => ownStore.names(userId, kind)).some((name) => {
    const kept = ownStore.read(userId, name);
    return kept && Date.now() - new Date(kept.savedAt) < MAX_AGE_MS;
  });
}

export const UNSAVED_HERE = 'יש כאן משהו שהתחלת לכתוב ועוד לא נשמר ביומן. ההתנתקות תמחק אותו מהמכשיר הזה.';
