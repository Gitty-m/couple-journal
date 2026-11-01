import { http } from './http.js';

const base = (spaceId) => `/spaces/${spaceId}/photos`;

export const photosApi = {
  /** Uploads one photo: the image, its small preview, and the metadata read from it (all fields optional). */
  upload(spaceId, { photo, thumb, meta }) {
    const form = new FormData();
    form.append('photo', photo, 'photo.jpg');
    form.append('thumb', thumb, 'thumb.jpg');
    for (const [key, value] of Object.entries(meta)) {
      if (value != null) form.append(key, String(value));
    }
    return http.post(base(spaceId), form);
  },

  /** Where to show a photo from. `photo` is { id, spaceId }; size is 'full' or 'thumb'. */
  fileUrl(photo, size = 'full') {
    return `/api${base(photo.spaceId)}/${photo.id}/file${size === 'thumb' ? '?size=thumb' : ''}`;
  },
};
