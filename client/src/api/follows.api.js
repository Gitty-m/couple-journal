import { http } from './http.js';

const base = (spaceId) => `/spaces/${spaceId}/follows`;

/** Follows made by a journal's profile, and who follows it. */
export const followsApi = {
  follow: (spaceId, profileId) => http.post(`${base(spaceId)}/${profileId}`),
  unfollow: (spaceId, profileId) => http.delete(`${base(spaceId)}/${profileId}`),
  following: (spaceId) => http.get(base(spaceId)),
  followers: (spaceId) => http.get(`${base(spaceId)}/followers`),
  removeFollower: (spaceId, profileId) => http.delete(`${base(spaceId)}/followers/${profileId}`),
};
