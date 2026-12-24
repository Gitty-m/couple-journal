import { http } from './http.js';

export const pushApi = {
  /** { publicKey }: the server's key, which this browser subscribes with. */
  key: () => http.get('/push/key'),
  /** This browser gets the reminders (what PushSubscription.toJSON() gives). */
  subscribe: (subscription) => http.post('/push/subscriptions', subscription),
  unsubscribe: (endpoint) => http.delete('/push/subscriptions', { endpoint }),
  /** { delivered, failed, devices } */
  test: () => http.post('/push/test'),
};
