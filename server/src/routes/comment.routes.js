import { Router } from 'express';
import { engagementController } from '../controllers/engagement.controller.js';
import { socialWriteLimiter } from '../middlewares/rateLimiters.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { validateBody } from '../middlewares/validate.js';
import { loadActingProfile } from '../middlewares/viewer.js';
import { commentSchema } from '../validators/social.validator.js';

// Mounted under /spaces/:spaceId: comments, replies and likes on comments by this space's profile
// (reading them is in social.routes.js).
const router = Router({ mergeParams: true });

router.use(loadActingProfile);
router.param('id', uuidParam);

router.post('/', socialWriteLimiter, validateBody(commentSchema), engagementController.addComment);
router.delete('/:id', engagementController.deleteComment);
router.post('/:id/like', socialWriteLimiter, engagementController.likeComment);
router.delete('/:id/like', engagementController.unlikeComment);

export default router;
