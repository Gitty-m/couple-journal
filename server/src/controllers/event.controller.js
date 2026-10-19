import { eventService } from '../services/event.service.js';
import { createUserOwnedCrudController } from './userOwnedCrud.controller.js';

export const eventController = createUserOwnedCrudController(eventService);
