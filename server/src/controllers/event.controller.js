import { eventService } from '../services/event.service.js';
import { createSpaceScopedCrudController } from './spaceScopedCrud.controller.js';

export const eventController = {
  ...createSpaceScopedCrudController(eventService),

  async dismissRecap(req, res) {
    await eventService.dismissRecap(req.space, req.params.id);
    res.status(204).end();
  },
};
