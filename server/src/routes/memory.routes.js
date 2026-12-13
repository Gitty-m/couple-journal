import { Router } from 'express';
import { memoryController } from '../controllers/memory.controller.js';
import { socialWriteLimiter } from '../middlewares/rateLimiters.js';
import { requireFeature } from '../middlewares/requireFeature.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { validateBody } from '../middlewares/validate.js';
import { loadActingProfile } from '../middlewares/viewer.js';
import { createMemorySchema, updateMemorySchema } from '../validators/memory.validator.js';
import { memoryTagsSchema, memoryVisibilitySchema } from '../validators/social.validator.js';
import { moveToSpaceSchema } from '../validators/space.validator.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

router.param('id', uuidParam);

router.get('/', memoryController.list);
router.get('/:id', memoryController.get);
router.post('/', validateBody(createMemorySchema), memoryController.create);
router.patch('/:id', validateBody(updateMemorySchema), memoryController.update);
router.delete('/:id', memoryController.remove); // to the trash
router.post('/:id/restore', memoryController.restore);
router.post('/:id/move', validateBody(moveToSpaceSchema), memoryController.move);
// Sharing with the world, as this space's profile
router.patch(
  '/:id/visibility',
  loadActingProfile,
  validateBody(memoryVisibilitySchema),
  memoryController.setVisibility,
);
router.put(
  '/:id/tags',
  requireFeature('tags'),
  loadActingProfile,
  socialWriteLimiter,
  validateBody(memoryTagsSchema),
  memoryController.setTags,
);

export default router;
