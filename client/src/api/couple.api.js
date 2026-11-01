import { http } from './http.js';

export const coupleApi = {
  createInvite: () => http.post('/couple/invite'),
  join: (code) => http.post('/couple/join', { code }),
  update: (profile) => http.patch('/couple', profile),
  disconnect: () => http.delete('/couple'),
};
