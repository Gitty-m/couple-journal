import { Router } from 'express';
import { feedController } from '../controllers/feed.controller.js';
import { requireFeature } from '../middlewares/requireFeature.js';
import { validateQuery } from '../middlewares/validate.js';
import { loadActingProfile } from '../middlewares/viewer.js';
import { feedQuerySchema } from '../validators/social.validator.js';

// Mounted under /spaces/:spaceId: the feed as this space's profile sees it.
const router = Router({ mergeParams: true });

router.use(loadActingProfile);
router.get(
  '/',
  validateQuery(feedQuerySchema),
  requireFeature('explore', { when: (req) => req.query.tab === 'explore' }),
  feedController.feed,
);

export default router;
