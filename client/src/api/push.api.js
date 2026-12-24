import { http } from './http.js';

export const pushApi = {
  /** { publicKey }: the server's key, which this browser subscribes with. */
  key: () => http.get('/push/key'),
  /** This browser gets the reminders (what PushSubscription.toJSON() gives). */
  subscribe: (subscription) => http.post('/push/subscriptions', subscription),
  unsubscribe: (endpoint) => http.delete('/push/subscriptions', { endpoint }),
  /** Whether this browser also hears when the partner adds something: { partnerNews }, null without reminders. */
  partnerNews: (endpoint) => http.post('/push/subscriptions/partner-news', { endpoint }),
  setPartnerNews: (endpoint, partnerNews) => http.put('/push/subscriptions/partner-news', { endpoint, partnerNews }),
  /** { delivered, failed, devices } */
  test: () => http.post('/push/test'),
};
