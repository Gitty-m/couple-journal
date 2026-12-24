import { http } from './http.js';

export const coupleApi = {
  /** { invite }: the one that still waits, or null. */
  getInvite: () => http.get('/couple/invite'),
  cancelInvite: () => http.delete('/couple/invite'),
  createInvite: () => http.post('/couple/invite'),
  join: (code) => http.post('/couple/join', { code }),
  update: (profile) => http.patch('/couple', profile),
  disconnect: () => http.delete('/couple'),
  /** { spaces }: shared journals disconnected in the last 30 days, each with endedAt, copyUntil, endedByMe, endedByName. */
  ended: () => http.get('/couple/ended'),
};
