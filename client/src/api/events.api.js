import { http } from './http.js';
import { createSpaceResourceApi } from './resource.js';

export const eventsApi = {
  ...createSpaceResourceApi('events'),
  /** Stops asking "איך היה?" about this event, for both partners. */
  dismissRecap: (event) => http.post(`/spaces/${event.spaceId}/events/${event.id}/dismiss-recap`),
};
