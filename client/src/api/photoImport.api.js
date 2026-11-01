import { http } from './http.js';

const base = (spaceId) => `/spaces/${spaceId}/photo-import`;

export const photoImportApi = {
  /** Groups uploaded photos into suggested moments: { moments, undatedPhotoIds, aiEnabled }. Nothing is saved yet. */
  plan: (spaceId, photoIds) => http.post(`${base(spaceId)}/plan`, { photoIds }),

  /** Saves the approved moments as memories and deletes the photos left out. */
  save: (spaceId, { moments, discardPhotoIds }) => http.post(base(spaceId), { moments, discardPhotoIds }),
};
