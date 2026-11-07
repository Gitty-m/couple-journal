import { memoryService } from '../services/memory.service.js';
import { socialMemoryService } from '../services/socialMemory.service.js';
import { tagService } from '../services/tag.service.js';
import { createSpaceScopedCrudController } from './spaceScopedCrud.controller.js';

export const memoryController = {
  ...createSpaceScopedCrudController(memoryService),

  /** Who sees it besides us: private / link / public (needs req.viewer, see loadActingProfile). */
  async setVisibility(req, res) {
    res.json(await socialMemoryService.setVisibility(req.viewer, req.space, req.params.id, req.body.visibility));
  },

  async setTags(req, res) {
    res.json(await tagService.setMemoryTags(req.viewer, req.space, req.params.id, req.body.profileIds));
  },
};
