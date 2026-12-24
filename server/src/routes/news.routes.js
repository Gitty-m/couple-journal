import { Router } from 'express';
import { newsController } from '../controllers/news.controller.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

router.get('/', newsController.get); // what the partner added since I last looked
router.post('/seen', newsController.markSeen);

export default router;
