import { eventService } from '../services/event.service.js';
import { createSpaceScopedCrudController } from './spaceScopedCrud.controller.js';

export const eventController = createSpaceScopedCrudController(eventService);
