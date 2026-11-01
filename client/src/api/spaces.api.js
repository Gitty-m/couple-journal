import { http } from './http.js';

export const spacesApi = {
  list: () => http.get('/spaces'),
};
