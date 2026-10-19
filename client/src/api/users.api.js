import { http } from './http.js';

export const usersApi = {
  getMe: () => http.get('/users/me'),
  updateMe: (profile) => http.patch('/users/me', profile),
};
