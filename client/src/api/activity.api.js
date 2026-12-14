import { http } from './http.js';

const PATH = '/users/me/activity';
/** `as`: the journal one is in, so what its profile blocked doesn't show. */
const query = (as, before) => `?${new URLSearchParams({ as, ...(before && { before }) })}`;

/** What the signed-in user viewed, liked, shared and saved. Theirs only, whichever journal they're in. */
export const activityApi = {
  /** `list`: 'viewed', 'liked', 'shared' or 'saved'. */
  list: (list, as, before) => http.get(`${PATH}/${list}${query(as, before)}`),
  view: (memoryId, as) => http.post(`${PATH}/viewed/${memoryId}${query(as)}`),
  clearViews: () => http.delete(`${PATH}/viewed`),
  save: (memoryId, as) => http.put(`${PATH}/saved/${memoryId}${query(as)}`),
  unsave: (memoryId) => http.delete(`${PATH}/saved/${memoryId}`),
};
