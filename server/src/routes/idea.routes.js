import { Router } from 'express';
import { ideaController } from '../controllers/idea.controller.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { validateBody } from '../middlewares/validate.js';
import { createIdeaSchema } from '../validators/idea.validator.js';
import { moveToSpaceSchema } from '../validators/space.validator.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

router.param('id', uuidParam);

router.get('/', ideaController.list);
router.post('/', validateBody(createIdeaSchema), ideaController.create);
router.delete('/:id', ideaController.remove); // to the trash
router.post('/:id/restore', ideaController.restore);
router.post('/:id/move', validateBody(moveToSpaceSchema), ideaController.move);

export default router;
