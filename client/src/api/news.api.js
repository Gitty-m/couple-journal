import { http } from './http.js';

/** What the partner added to the couple journal since I last looked. */
export const newsApi = {
  /** { partnerName, count, items: [{ kind: 'memory' | 'event' | 'idea', id, title, date, at }] } */
  get: (spaceId) => http.get(`/spaces/${spaceId}/news`),
  seen: (spaceId) => http.post(`/spaces/${spaceId}/news/seen`),
};
