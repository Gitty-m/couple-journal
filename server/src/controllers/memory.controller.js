import { memoryService } from '../services/memory.service.js';
import { newsService } from '../services/news.service.js';
import { socialMemoryService } from '../services/socialMemory.service.js';
import { tagService } from '../services/tag.service.js';
import { createSpaceScopedCrudController } from './spaceScopedCrud.controller.js';

const crud = createSpaceScopedCrudController(memoryService, 'memory');

export const memoryController = {
  ...crud,

  async create(req, res) {
    const memory = await memoryService.create(req.space, req.user.id, req.body);
    res.status(201).json(memory);
    // A memory saved again (its answer was lost) is news only once
    if (memory.revision === 1 && Date.now() - new Date(memory.createdAt) < 60_000)
      await newsService.tell(req.space, req.user, { kind: 'memory', id: memory.id, title: memory.title, count: 1 });
  },

  /** Who sees it besides us: private / link / public (needs req.viewer, see loadActingProfile). */
  async setVisibility(req, res) {
    res.json(await socialMemoryService.setVisibility(req.viewer, req.space, req.params.id, req.body.visibility));
  },

  /** What it said before its edits in the last 30 days. */
  async versions(req, res) {
    res.json(await memoryService.versions(req.space, req.params.id, req.user.id));
  },

  async restoreVersion(req, res) {
    res.json(await memoryService.restoreVersion(req.space, req.params.id, req.params.versionId, req.user.id));
  },

  async setTags(req, res) {
    res.json(await tagService.setMemoryTags(req.viewer, req.space, req.params.id, req.body.profileIds));
  },
};
