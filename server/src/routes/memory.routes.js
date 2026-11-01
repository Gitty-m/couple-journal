import { Router } from 'express';
import { memoryController } from '../controllers/memory.controller.js';
import { validateBody } from '../middlewares/validate.js';
import { createMemorySchema, updateMemorySchema } from '../validators/memory.validator.js';
import { moveToSpaceSchema } from '../validators/space.validator.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

router.get('/', memoryController.list);
router.post('/', validateBody(createMemorySchema), memoryController.create);
router.patch('/:id', validateBody(updateMemorySchema), memoryController.update);
router.delete('/:id', memoryController.remove);
router.post('/:id/move', validateBody(moveToSpaceSchema), memoryController.move);

export default router;
