import { http } from './http.js';

/** Writing to whoever runs the journal about a problem with the app. Works signed out too. */
export const problemsApi = {
  send: (text, details) => http.post('/problems', { text, details }),
};
