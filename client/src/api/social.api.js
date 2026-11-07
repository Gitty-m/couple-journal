import { http } from './http.js';

/** Builds a query string, leaving out empty values. `as` is the space whose profile is looking. */
function query(params) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
}

const profilePath = (handle) => `/social/profiles/${encodeURIComponent(handle)}`;

/**
 * Public reads: profiles, shared memories and their photos. They work signed out too (shared links);
 * a signed-in user passes `as` (a space id) to look as that journal's profile.
 */
export const socialApi = {
  directory: (as, { q, offset } = {}) => http.get(`/social/profiles${query({ as, q, offset })}`),
  profile: (handle, as) => http.get(`${profilePath(handle)}${query({ as })}`),
  profileMemories: (handle, as, before) => http.get(`${profilePath(handle)}/memories${query({ as, before })}`),
  profileTagged: (handle, as) => http.get(`${profilePath(handle)}/tagged${query({ as })}`),
  profileStories: (handle, as) => http.get(`${profilePath(handle)}/stories${query({ as })}`),
  memory: (id, as) => http.get(`/social/memories/${id}${query({ as })}`),
  comments: (id, as) => http.get(`/social/memories/${id}/comments${query({ as })}`),

  /** Any photo shown socially (memories, stories, profile pictures); the server checks who may see it. */
  photoUrl: (photoId, size = 'thumb') => `/api/social/photos/${photoId}/file${size === 'thumb' ? '?size=thumb' : ''}`,
};
