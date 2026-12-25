import { eventService } from '../services/event.service.js';
import { newsService } from '../services/news.service.js';
import { createSpaceScopedCrudController } from './spaceScopedCrud.controller.js';

export const eventController = {
  ...createSpaceScopedCrudController(eventService, 'event'),

  async create(req, res) {
    const event = await eventService.create(req.space, req.user.id, req.body);
    res.status(201).json(event);
    if (!event.isRepeat)
      await newsService.tell(req.space, req.user, { kind: 'event', id: event.id, title: event.title, count: 1 });
  },

  async dismissRecap(req, res) {
    await eventService.dismissRecap(req.space, req.params.id);
    res.status(204).end();
  },
};
