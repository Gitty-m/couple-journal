import { http } from './http.js';

/** Reporting something in the community, as a journal's profile. */
export const reportsApi = {
  /** report: { targetType, targetId, reason, note } */
  send: (spaceId, report) => http.post(`/spaces/${spaceId}/reports`, report),
};
