import { http } from './http.js';

const base = (spaceId) => `/spaces/${spaceId}/photo-import`;

export const photoImportApi = {
  /**
   * Groups uploaded photos into suggested moments: { moments, undatedPhotoIds, aiEnabled }. Nothing is saved yet.
   * `useAi`: the user agreed to send a few small photos of each moment to the AI service.
   */
  plan: (spaceId, { photoIds, useAi }) => http.post(`${base(spaceId)}/plan`, { photoIds, useAi }, { patient: true }),

  /** Saves the approved moments as memories and deletes the photos left out. */
  save: (spaceId, { moments, discardPhotoIds }) =>
    http.post(base(spaceId), { moments, discardPhotoIds }, { patient: true }),
};
