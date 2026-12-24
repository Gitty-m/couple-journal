import { photoImportService } from '../services/photoImport.service.js';

export const photoImportController = {
  async plan(req, res) {
    res.json(await photoImportService.plan(req.space, req.user.id, req.body));
  },

  async save(req, res) {
    res.status(201).json(await photoImportService.save(req.space, req.user.id, req.body));
  },
};
