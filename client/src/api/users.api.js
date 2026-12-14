import { http } from './http.js';

export const usersApi = {
  getMe: () => http.get('/users/me'),
  updateMe: (profile) => http.patch('/users/me', profile),
  /** { memories, photos, events, ideas, bytes }: what the copy at `exportUrl` would hold. The browser downloads that one. */
  exportSummary: () => http.get('/users/me/export/summary'),
  exportUrl: '/api/users/me/export',
};
