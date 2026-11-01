import { http } from './http.js';
import { createSpaceResourceApi } from './resource.js';

const resource = createSpaceResourceApi('ideas');

export const ideasApi = {
  ...resource,
  list: (spaceId, category) =>
    resource.list(spaceId, category ? `?category=${encodeURIComponent(category)}` : ''),
  getSuggestions: () => http.get('/idea-suggestions'),
};
