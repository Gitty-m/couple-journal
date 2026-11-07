import { Router } from 'express';
import { blockController } from '../controllers/block.controller.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { loadActingProfile } from '../middlewares/viewer.js';

// Mounted under /spaces/:spaceId: profiles this space's profile blocked.
const router = Router({ mergeParams: true });

router.use(loadActingProfile);
router.param('profileId', uuidParam);

router.get('/', blockController.list);
router.post('/:profileId', blockController.block);
router.delete('/:profileId', blockController.unblock);

export default router;
