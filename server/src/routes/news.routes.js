import { Router } from 'express';
import { newsController } from '../controllers/news.controller.js';
import { validateBody } from '../middlewares/validate.js';
import { seenSchema } from '../validators/news.validator.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

router.get('/', newsController.get); // what the partner added since I last looked
router.post('/seen', validateBody(seenSchema), newsController.markSeen);

export default router;
