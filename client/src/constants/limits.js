/**
 * The journal's limits, in one place: the server enforces them (validators, services) and the app says them before
 * anything is sent (forms, pickers). The server imports this file, as it does utils/dates.js.
 */
export const LIMITS = Object.freeze({
  /** Characters in a memory's text. */
  memoryText: 5000,
  /** Photos one memory can get by hand. An import can make a larger one, and it stays editable. */
  memoryPhotos: 50,
  /** Photos in one import. */
  importPhotos: 1000,
  /** Recordings and videos in one memory. */
  memoryMedia: 10,
  /** The largest file of each kind, in MB: a voice note of several minutes, a short video from a phone. */
  mediaMb: Object.freeze({ audio: 20, video: 100 }),
});

/** How long what was deleted waits in the trash (memories, events, ideas, photos, recordings) before it goes for good. */
export const TRASH_DAYS = 30;
