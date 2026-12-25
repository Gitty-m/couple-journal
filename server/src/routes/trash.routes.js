import { Router } from 'express';
import { trashController } from '../controllers/trash.controller.js';
import { uuidParam } from '../middlewares/uuidParam.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
// (Restoring is POST /memories/:id/restore, /events/:id/restore, /ideas/:id/restore and /photos/:id/restore.)
const router = Router({ mergeParams: true });

router.param('id', uuidParam);

router.get('/', trashController.list);
router.delete('/memories/:id', trashController.purgeMemory);
router.delete('/events/:id', trashController.purgeEvent);
router.delete('/ideas/:id', trashController.purgeIdea);
router.delete('/photos/:id', trashController.purgePhoto);
router.delete('/media/:id', trashController.purgeMedia);

export default router;
