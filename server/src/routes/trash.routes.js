import { Router } from 'express';
import { trashController } from '../controllers/trash.controller.js';
import { uuidParam } from '../middlewares/uuidParam.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
// (Restoring is POST /memories/:id/restore and POST /events/:id/restore.)
const router = Router({ mergeParams: true });

router.param('id', uuidParam);

router.get('/', trashController.list);
router.delete('/memories/:id', trashController.purgeMemory);
router.delete('/events/:id', trashController.purgeEvent);

export default router;
