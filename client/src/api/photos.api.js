import { http } from './http.js';

const base = (spaceId) => `/spaces/${spaceId}/photos`;

export const photosApi = {
  /**
   * Uploads one photo: the image, and when and where it was taken (all fields optional). Sent again with the same
   * `uploadKey`, it is stored only once.
   */
  upload(spaceId, { photo, meta, uploadKey }) {
    const form = new FormData();
    form.append('photo', photo, 'photo.jpg');
    for (const [key, value] of Object.entries({ ...meta, uploadKey })) {
      if (value != null) form.append(key, String(value));
    }
    return http.post(base(spaceId), form);
  },

  /** Of these uploads of ours, the ones that still wait to be saved in a memory. */
  waiting: (spaceId, photoIds) => http.post(`${base(spaceId)}/staged`, { photoIds }),

  /** Deletes a photo (e.g. one uploaded for a memory that wasn't saved). */
  remove: (spaceId, id) => http.delete(`${base(spaceId)}/${id}`),

  /** { place }: a short name for where it was taken, or null. */
  place: (spaceId, id) => http.get(`${base(spaceId)}/${id}/place`),

  /** Where to show a photo from. `photo` is { id, spaceId }; size is 'full' or 'thumb'. */
  fileUrl(photo, size = 'full') {
    return `/api${base(photo.spaceId)}/${photo.id}/file${size === 'thumb' ? '?size=thumb' : ''}`;
  },
};
