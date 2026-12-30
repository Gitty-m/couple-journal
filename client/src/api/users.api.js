import { http } from './http.js';

export const usersApi = {
  /** `options.asking401`: only asks whether the session is still there (see http.js). */
  getMe: (options) => http.get('/users/me', options),
  updateMe: (profile) => http.patch('/users/me', profile),
  /** { currentPassword, newPassword }: every other device signs out. */
  changePassword: (passwords) => http.put('/users/me/password', passwords),
  /** { currentPassword }: a new recovery code, { code }, shown once. It replaces the old one. */
  makeRecoveryCode: (passwords) => http.post('/users/me/recovery-code', passwords),
  removeRecoveryCode: () => http.delete('/users/me/recovery-code'),
  /** { memories, photos, events, ideas, bytes }: what the copy at `exportUrl` would hold. The browser downloads that one. */
  exportSummary: () => http.get('/users/me/export/summary'),
  exportUrl: '/api/users/me/export',
  /** Brings back a copy (the ZIP from exportUrl) into the journals: { memories, photos, events, ideas, alreadyThere,
   * media, skipped, missingPhotos, missingMedia, waiting, noCouple, full }. A shared journal in it that isn't the one of
   * now waits (`waiting`: [{ members, memories }]) until `coupleInto` says where to: 'personal' or 'couple'. */
  restore: (file, coupleInto) => {
    const form = new FormData();
    form.set('archive', file);
    return http.post(`/users/me/restore${coupleInto ? `?coupleInto=${coupleInto}` : ''}`, form);
  },
  /** { sharedStays }: how many shared journals would stay with someone else if the account were deleted now. */
  deletionPreview: () => http.get('/users/me/deletion-preview'),
  /** { password } or, for an account that signs in only with Google, { email }. */
  deleteMe: (confirmation) => http.delete('/users/me', confirmation),
};
