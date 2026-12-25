import { http } from './http.js';

export const usersApi = {
  getMe: () => http.get('/users/me'),
  updateMe: (profile) => http.patch('/users/me', profile),
  /** { currentPassword, newPassword }: every other device signs out. */
  changePassword: (passwords) => http.put('/users/me/password', passwords),
  /** { currentPassword }: a new recovery code, { code }, shown once. It replaces the old one. */
  makeRecoveryCode: (passwords) => http.post('/users/me/recovery-code', passwords),
  removeRecoveryCode: () => http.delete('/users/me/recovery-code'),
  /** { memories, photos, events, ideas, bytes }: what the copy at `exportUrl` would hold. The browser downloads that one. */
  exportSummary: () => http.get('/users/me/export/summary'),
  exportUrl: '/api/users/me/export',
  /** { password } or, for an account that signs in only with Google, { email }. */
  deleteMe: (confirmation) => http.delete('/users/me', confirmation),
};
