import { http } from './http.js';

/** Likes and comments by a journal's profile. (Reading comments is socialApi.comments.) */
export const engagementApi = {
  like: (spaceId, memoryId) => http.post(`/spaces/${spaceId}/likes/${memoryId}`),
  unlike: (spaceId, memoryId) => http.delete(`/spaces/${spaceId}/likes/${memoryId}`),
  /** A comment on the memory; with `parentId`, a reply to that comment. */
  comment: (spaceId, memoryId, text, parentId) =>
    http.post(`/spaces/${spaceId}/comments`, { memoryId, text, parentId }),
  deleteComment: (spaceId, commentId) => http.delete(`/spaces/${spaceId}/comments/${commentId}`),
  likeComment: (spaceId, commentId) => http.post(`/spaces/${spaceId}/comments/${commentId}/like`),
  unlikeComment: (spaceId, commentId) => http.delete(`/spaces/${spaceId}/comments/${commentId}/like`),
};
