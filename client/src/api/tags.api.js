import { http } from './http.js';

export const tagsApi = {
  /** Tags of the journal's profile waiting for its approval. */
  requests: (spaceId) => http.get(`/spaces/${spaceId}/tags/requests`),
  approve: (spaceId, tagId) => http.post(`/spaces/${spaceId}/tags/${tagId}/approve`),
  decline: (spaceId, tagId) => http.post(`/spaces/${spaceId}/tags/${tagId}/decline`),
  /** Sets who is tagged in one of our memories (new ones wait for approval). */
  setMemoryTags: (spaceId, memoryId, profileIds) =>
    http.put(`/spaces/${spaceId}/memories/${memoryId}/tags`, { profileIds }),
};
