import { Router } from 'express';
import { engagementController } from '../controllers/engagement.controller.js';
import { socialWriteLimiter } from '../middlewares/rateLimiters.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { loadActingProfile } from '../middlewares/viewer.js';

// Mounted under /spaces/:spaceId: likes by this space's profile.
const router = Router({ mergeParams: true });

router.use(loadActingProfile);
router.param('memoryId', uuidParam);

router.post('/:memoryId', socialWriteLimiter, engagementController.like);
router.delete('/:memoryId', engagementController.unlike);

export default router;
