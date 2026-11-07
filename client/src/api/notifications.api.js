import { http } from './http.js';

const base = (spaceId) => `/spaces/${spaceId}/notifications`;

export const notificationsApi = {
  list: (spaceId, before) => http.get(`${base(spaceId)}${before ? `?${new URLSearchParams({ before })}` : ''}`),
  unreadCount: (spaceId) => http.get(`${base(spaceId)}/unread-count`),
  markRead: (spaceId) => http.post(`${base(spaceId)}/read`),
};
