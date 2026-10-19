import { http } from './http.js';
import { createResourceApi } from './resource.js';

const resource = createResourceApi('/ideas');

export const ideasApi = {
  ...resource,
  list: (category) => resource.list(category ? `?category=${encodeURIComponent(category)}` : ''),
  getSuggestions: () => http.get('/ideas/suggestions'),
};
