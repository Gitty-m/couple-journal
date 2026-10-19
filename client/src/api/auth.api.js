import { http } from './http.js';

export const authApi = {
  getConfig: () => http.get('/auth/config'),
  register: (credentials) => http.post('/auth/register', credentials),
  login: (credentials) => http.post('/auth/login', credentials),
  loginWithGoogle: (credential) => http.post('/auth/google', { credential }),
  logout: () => http.post('/auth/logout'),
};
