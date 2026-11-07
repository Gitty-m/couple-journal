import { http } from './http.js';

/** Likes and comments by a journal's profile. (Reading comments is socialApi.comments.) */
export const engagementApi = {
  like: (spaceId, memoryId) => http.post(`/spaces/${spaceId}/likes/${memoryId}`),
  unlike: (spaceId, memoryId) => http.delete(`/spaces/${spaceId}/likes/${memoryId}`),
  comment: (spaceId, memoryId, text) => http.post(`/spaces/${spaceId}/comments`, { memoryId, text }),
  deleteComment: (spaceId, commentId) => http.delete(`/spaces/${spaceId}/comments/${commentId}`),
};
