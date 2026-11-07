import { http } from './http.js';
import { createSpaceResourceApi } from './resource.js';

export const memoriesApi = {
  ...createSpaceResourceApi('memories'),

  /** Who sees it besides us: 'private' | 'link' | 'public'. Public needs a public profile (409 profile_private). */
  setVisibility: (spaceId, id, visibility) => http.patch(`/spaces/${spaceId}/memories/${id}/visibility`, { visibility }),
};
