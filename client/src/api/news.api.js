import { http } from './http.js';

/** What the partner added to the couple journal since I last looked. */
export const newsApi = {
  /** { partnerName, count, items: [{ kind: 'memory' | 'event' | 'idea', id, title, date, at }] } */
  get: (spaceId) => http.get(`/spaces/${spaceId}/news`),
  /** `until`: when the newest one that was shown came. */
  seen: (spaceId, until) => http.post(`/spaces/${spaceId}/news/seen`, { until }),
};
