import { Router } from 'express';
import { reportController } from '../controllers/report.controller.js';
import { socialWriteLimiter } from '../middlewares/rateLimiters.js';
import { validateBody } from '../middlewares/validate.js';
import { loadActingProfile } from '../middlewares/viewer.js';
import { reportSchema } from '../validators/report.validator.js';

// Mounted under /spaces/:spaceId: this space's profile reporting something in the community.
const router = Router({ mergeParams: true });

router.post('/', loadActingProfile, socialWriteLimiter, validateBody(reportSchema), reportController.create);

export default router;
