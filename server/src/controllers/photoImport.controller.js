import { newsService } from '../services/news.service.js';
import { photoImportService } from '../services/photoImport.service.js';

export const photoImportController = {
  async plan(req, res) {
    res.json(await photoImportService.plan(req.space, req.user.id, req.body));
  },

  async save(req, res) {
    const saved = await photoImportService.save(req.space, req.user.id, req.body);
    res.status(201).json(saved);
    const count = saved.created ?? 0;
    if (count)
      await newsService.tell(req.space, req.user, { kind: 'memory', count, title: req.body.moments?.[0]?.title });
  },
};
