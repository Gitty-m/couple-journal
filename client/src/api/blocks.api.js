import { http } from './http.js';

export const blocksApi = {
  list: (spaceId) => http.get(`/spaces/${spaceId}/blocks`),
  block: (spaceId, profileId) => http.post(`/spaces/${spaceId}/blocks/${profileId}`),
  unblock: (spaceId, profileId) => http.delete(`/spaces/${spaceId}/blocks/${profileId}`),
};
