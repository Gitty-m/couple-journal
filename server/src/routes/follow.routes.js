import { Router } from 'express';
import { followController } from '../controllers/follow.controller.js';
import { socialWriteLimiter } from '../middlewares/rateLimiters.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { loadActingProfile } from '../middlewares/viewer.js';

// Mounted under /spaces/:spaceId: who this space's profile follows, and who follows it.
const router = Router({ mergeParams: true });

router.use(loadActingProfile);
router.param('profileId', uuidParam);

router.get('/', followController.following);
router.get('/followers', followController.followers);
router.delete('/followers/:profileId', followController.removeFollower);
router.post('/:profileId', socialWriteLimiter, followController.follow);
router.delete('/:profileId', followController.unfollow);

export default router;
