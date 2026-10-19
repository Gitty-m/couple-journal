/** HTTP handlers for a service built with createUserOwnedCrudService. */
export function createUserOwnedCrudController(service) {
  return {
    async list(req, res) {
      res.json(await service.list(req.user.id));
    },

    async create(req, res) {
      res.status(201).json(await service.create(req.user.id, req.body));
    },

    async update(req, res) {
      res.json(await service.update(req.user.id, req.params.id, req.body));
    },

    async remove(req, res) {
      await service.remove(req.user.id, req.params.id);
      res.status(204).end();
    },
  };
}
