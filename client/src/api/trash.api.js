import { http } from './http.js';

/**
 * Deleted memories and events, and photos taken out of memories, wait 30 days in the trash.
 * `kind` is 'memories', 'events', 'ideas', 'photos' or 'media' (recordings and videos).
 */
export const trashApi = {
  /** { memories, events, photos }: each item with `deletedByName` and `daysLeft`; a photo also with `memoryTitle`. */
  list: (spaceId) => http.get(`/spaces/${spaceId}/trash`),
  restore: (kind, item) => http.post(`/spaces/${item.spaceId}/${kind}/${item.id}/restore`),
  /** Deletes it for good. */
  purge: (kind, item) => http.delete(`/spaces/${item.spaceId}/trash/${kind}/${item.id}`),
};
