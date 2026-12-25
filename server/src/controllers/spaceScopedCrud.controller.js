import { newsService } from '../services/news.service.js';

/**
 * HTTP handlers for a service built with createSpaceScopedCrudService. Expects req.space (requireSpaceMember). `kind` is
 * what the partner is told was added, when a row is shared with the couple journal.
 */
export function createSpaceScopedCrudController(service, kind) {
  return {
    async list(req, res) {
      res.json(await service.list(req.space, req.user.id));
    },

    async get(req, res) {
      res.json(await service.get(req.space, req.user.id, req.params.id));
    },

    async create(req, res) {
      res.status(201).json(await service.create(req.space, req.user.id, req.body));
    },

    async update(req, res) {
      res.json(await service.update(req.space, req.params.id, req.body, req.user.id));
    },

    async remove(req, res) {
      await service.remove(req.space, req.params.id, req.user.id);
      res.status(204).end();
    },

    /** Out of the trash (events and memories). */
    async restore(req, res) {
      res.json(await service.restore(req.space, req.params.id));
    },

    async move(req, res) {
      const row = await service.move(req.user.id, req.space, req.params.id, req.body.spaceId);
      res.json(row);
      if (row.spaceId === req.space.id || !row.sharedAt) return;
      const what = { kind, id: row.id, title: row.title ?? row.text, count: 1 };
      await newsService.tell({ id: row.spaceId, type: 'couple' }, req.user, what);
    },
  };
}
