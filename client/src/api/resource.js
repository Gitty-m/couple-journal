import { http } from './http.js';

/**
 * Standard REST calls for a collection that lives in a space,
 * e.g. createSpaceResourceApi('events') → /spaces/:spaceId/events.
 */
export function createSpaceResourceApi(resource) {
  const base = (spaceId) => `/spaces/${spaceId}/${resource}`;
  return {
    list: (spaceId, query = '') => http.get(`${base(spaceId)}${query}`),
    create: (spaceId, data) => http.post(base(spaceId), data),
    update: (spaceId, id, data) => http.patch(`${base(spaceId)}/${id}`, data),
    remove: (spaceId, id) => http.delete(`${base(spaceId)}/${id}`),
    /** Moves an item to another of the user's spaces (e.g. sharing it with the couple). */
    move: (spaceId, id, targetSpaceId) => http.post(`${base(spaceId)}/${id}/move`, { spaceId: targetSpaceId }),
  };
}
