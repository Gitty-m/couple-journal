import { newsService } from '../services/news.service.js';
import { photoImportService } from '../services/photoImport.service.js';

export const photoImportController = {
  async plan(req, res) {
    res.json(await photoImportService.plan(req.space, req.user.id, req.body));
  },

  async save(req, res) {
    const { created, memoryIds } = await photoImportService.save(req.space, req.user.id, req.body);
    res.status(201).json({ created });
    if (created) await newsService.tell(req.space, req.user, { kind: 'memory', ids: memoryIds });
  },
};
