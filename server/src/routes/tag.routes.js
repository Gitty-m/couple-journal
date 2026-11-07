import { Router } from 'express';
import { tagController } from '../controllers/tag.controller.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { loadActingProfile } from '../middlewares/viewer.js';

// Mounted under /spaces/:spaceId: tags of this space's profile, waiting for approval.
// (Tagging others in a memory is PUT /memories/:id/tags.)
const router = Router({ mergeParams: true });

router.use(loadActingProfile);
router.param('id', uuidParam);

router.get('/requests', tagController.requests);
router.post('/:id/approve', tagController.approve);
router.post('/:id/decline', tagController.decline);

export default router;
