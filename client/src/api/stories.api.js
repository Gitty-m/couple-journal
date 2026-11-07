import { http } from './http.js';

const base = (spaceId) => `/spaces/${spaceId}/stories`;

export const storiesApi = {
  /** The stories bar as a journal's profile sees it: [{ profile, isMine, hasUnseen, stories }]. */
  feed: (spaceId) => http.get(base(spaceId)),

  /** data: { kind, text, background, visibility, refProfileId?, refMemoryId?, tagProfileIds[] }; image for photo stories. */
  create(spaceId, data, image) {
    const form = new FormData();
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined || value === null) continue;
      form.append(key, Array.isArray(value) ? value.join(',') : String(value));
    }
    if (image) {
      form.append('photo', image.photo, 'story.jpg');
      form.append('thumb', image.thumb, 'story-thumb.jpg');
      if (image.meta?.width) form.append('width', String(image.meta.width));
      if (image.meta?.height) form.append('height', String(image.meta.height));
    }
    return http.post(base(spaceId), form);
  },

  view: (spaceId, storyId) => http.post(`${base(spaceId)}/${storyId}/views`),
  remove: (spaceId, storyId) => http.delete(`${base(spaceId)}/${storyId}`),
};
