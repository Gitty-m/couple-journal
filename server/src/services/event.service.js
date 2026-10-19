import { Event } from '../models/index.js';
import { createUserOwnedCrudService } from './userOwnedCrud.service.js';

export const eventService = createUserOwnedCrudService(Event, {
  order: [['date', 'ASC']],
  notFoundMessage: 'האירוע לא נמצא',
});
