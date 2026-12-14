import { photosApi } from '../../api/photos.api.js';
import { ownStore } from '../../utils/ownStore.js';
import { uploadMany } from './uploadMany.js';

const NAME = 'import';

/** What tells one file from another when it's chosen again: the browser gives no path, and no id. */
const markOf = (file) => `${file.name}|${file.size}`;

/**
 * The uploads of one import. The device remembers which of the chosen files the server already has, until the import is
 * saved or dropped (`forget`): after a reload, or a connection that was lost, choosing the same photos again sends only
 * the missing ones. `choices`: { spaceId, mode, useAi }.
 */
export function importUploads(userId) {
  let stored = {}; // mark → photo id

  /** What an earlier import sent and the server still keeps (it keeps photos no one saved for a day), or null. */
  async function findEarlier() {
    const before = ownStore.read(userId, NAME); // { choices, stored }
    if (!before) return null;
    const waiting = await photosApi.waiting(before.choices.spaceId, Object.values(before.stored));
    const ids = new Set(waiting.map((photo) => photo.id));
    if (ids.size === 0) return null;
    const kept = Object.entries(before.stored).filter(([, id]) => ids.has(id));
    return { choices: before.choices, stored: Object.fromEntries(kept) };
  }

  return {
    photoIds: () => Object.values(stored),

    /** { choices, photoIds } of an earlier import that was cut off, to offer going on with it. */
    async leftover() {
      const earlier = await findEarlier().catch(() => null);
      return earlier && { choices: earlier.choices, photoIds: Object.values(earlier.stored) };
    },

    /** Starts with these files: the ones that got there last time aren't sent again. */
    async begin(files, { spaceId }) {
      const chosen = new Set(files.map(markOf));
      const earlier = await findEarlier().catch(() => null);
      const known = earlier?.choices.spaceId === spaceId ? Object.entries(earlier.stored) : [];
      stored = Object.fromEntries(known.filter(([mark]) => chosen.has(mark)));
    },

    /** Sends whatever of `files` the server doesn't have. Resolves to { missing, error }, see uploadMany. */
    send(files, choices, { isCurrent, onStored, onUnopened }) {
      return uploadMany(
        files.filter((file) => !stored[markOf(file)]),
        {
          spaceId: choices.spaceId,
          isCurrent,
          onUnopened,
          onStored(file, id) {
            stored[markOf(file)] = id;
            ownStore.write(userId, NAME, { choices, stored });
            onStored();
          },
        },
      );
    },

    forget: () => ownStore.remove(userId, NAME),
  };
}
