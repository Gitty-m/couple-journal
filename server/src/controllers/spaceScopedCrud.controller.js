/** HTTP handlers for a service built with createSpaceScopedCrudService. Expects req.space (requireSpaceMember). */
export function createSpaceScopedCrudController(service) {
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
      await service.remove(req.space, req.params.id);
      res.status(204).end();
    },

    async move(req, res) {
      res.json(await service.move(req.user.id, req.space, req.params.id, req.body.spaceId));
    },
  };
}
