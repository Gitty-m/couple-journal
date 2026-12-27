import { http } from './http.js';

const base = (spaceId) => `/spaces/${spaceId}/media`;

/** A memory's voice recordings and videos. */
export const mediaApi = {
  /**
   * `kind`: 'audio' or 'video'. Returns { id, spaceId, kind, mime }, waiting to be saved into a memory. `options` as in
   * http.upload: how much of it is out, and how to stop it.
   */
  upload(spaceId, file, kind, options) {
    const form = new FormData();
    form.append('kind', kind);
    form.append('file', file, file.name || kind);
    return http.upload(base(spaceId), form, options);
  },

  /** Of these uploads of ours, the ones that still wait to be saved in a memory. */
  waiting: (spaceId, mediaIds) => http.post(`${base(spaceId)}/staged`, { mediaIds }),

  /** Deletes one not saved into a memory yet. */
  remove: (spaceId, id) => http.delete(`${base(spaceId)}/${id}`),

  fileUrl: (item) => `/api${base(item.spaceId)}/${item.id}/file`,
};
