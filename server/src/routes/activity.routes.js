import { Router } from 'express';
import { activityController } from '../controllers/activity.controller.js';
import { socialWriteLimiter } from '../middlewares/rateLimiters.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { validateQuery } from '../middlewares/validate.js';
import { resolveViewer } from '../middlewares/viewer.js';
import { activityQuerySchema } from '../validators/social.validator.js';

// Mounted under /users/me, which already checked auth. ?as=<spaceId> says which of the user's profiles is looking, as
// in /social, so what that profile blocked doesn't show.
const router = Router();

router.param('memoryId', uuidParam);
router.use(validateQuery(activityQuerySchema), resolveViewer);

router.get('/:list', activityController.list);
router.delete('/viewed', activityController.clearViews);
router.post('/viewed/:memoryId', activityController.view);
router.put('/saved/:memoryId', socialWriteLimiter, activityController.save);
router.delete('/saved/:memoryId', activityController.unsave);

export default router;
