import { http } from './http.js';

/** Standard REST calls for a user-owned collection, e.g. createResourceApi('/events'). */
export function createResourceApi(basePath) {
  return {
    list: (query = '') => http.get(`${basePath}${query}`),
    create: (data) => http.post(basePath, data),
    update: (id, data) => http.patch(`${basePath}/${id}`, data),
    remove: (id) => http.delete(`${basePath}/${id}`),
  };
}
