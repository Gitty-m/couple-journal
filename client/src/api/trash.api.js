import { http } from './http.js';

/** Deleted memories and events wait 30 days in the trash. `kind` is 'memories' or 'events'. */
export const trashApi = {
  /** { memories, events }: each item with `deletedByName` and `daysLeft`. */
  list: (spaceId) => http.get(`/spaces/${spaceId}/trash`),
  restore: (kind, item) => http.post(`/spaces/${item.spaceId}/${kind}/${item.id}/restore`),
  /** Deletes it for good. */
  purge: (kind, item) => http.delete(`/spaces/${item.spaceId}/trash/${kind}/${item.id}`),
};
