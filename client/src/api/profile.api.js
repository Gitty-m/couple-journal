import { http } from './http.js';

const base = (spaceId) => `/spaces/${spaceId}/profile`;

/** A journal's own profile ("שלי" personal, "שלנו" couple). */
export const profileApi = {
  get: (spaceId) => http.get(base(spaceId)),
  update: (spaceId, data) => http.patch(base(spaceId), data),
  checkHandle: (spaceId, handle) => http.get(`${base(spaceId)}/handle-check?${new URLSearchParams({ handle })}`),

  setAvatar(spaceId, { photo, thumb, meta }) {
    const form = new FormData();
    form.append('photo', photo, 'avatar.jpg');
    form.append('thumb', thumb, 'avatar-thumb.jpg');
    if (meta?.width) form.append('width', String(meta.width));
    if (meta?.height) form.append('height', String(meta.height));
    return http.put(`${base(spaceId)}/avatar`, form);
  },

  removeAvatar: (spaceId) => http.delete(`${base(spaceId)}/avatar`),
};
