import { http } from './http.js';

export const authApi = {
  getConfig: () => http.get('/auth/config'),
  register: (credentials) => http.post('/auth/register', credentials),
  login: (credentials) => http.post('/auth/login', credentials),
  loginWithGoogle: (credential) => http.post('/auth/google', { credential }),
  logout: () => http.post('/auth/logout'),
  /** Ends every session of the account, on every device, this one too. */
  logoutEverywhere: () => http.post('/auth/logout-everywhere'),
  /** The account's signed-in devices: [{ id, device, createdAt, lastSeenAt, current }] */
  sessions: () => http.get('/auth/sessions'),
  /** Signs one device out (a lost phone, from the computer). */
  endSession: (id) => http.delete(`/auth/sessions/${id}`),
};
