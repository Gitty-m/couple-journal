import { http } from './http.js';

/** The feed as a journal's profile sees it. tab: 'following' | 'explore'; before: where the last page ended. */
export const feedApi = {
  get: (spaceId, { tab, before } = {}) =>
    http.get(`/spaces/${spaceId}/feed?${new URLSearchParams({ tab, ...(before && { before }) })}`),
};
