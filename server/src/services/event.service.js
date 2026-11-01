import { Event } from '../models/index.js';
import { createSpaceScopedCrudService } from './spaceScopedCrud.service.js';

export const eventService = createSpaceScopedCrudService(Event, {
  order: [['date', 'ASC']],
  notFoundMessage: 'האירוע לא נמצא',
});
