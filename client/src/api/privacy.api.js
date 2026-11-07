import { http } from './http.js';

/** The privacy center of a journal's profile. */
export const privacyApi = {
  summary: (spaceId) => http.get(`/spaces/${spaceId}/privacy`),
  /** Makes the profile, every memory and the active stories private at once. */
  lockdown: (spaceId) => http.post(`/spaces/${spaceId}/privacy/lockdown`),
};
