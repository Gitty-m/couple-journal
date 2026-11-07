import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller.js';
import { validateQuery } from '../middlewares/validate.js';
import { loadActingProfile } from '../middlewares/viewer.js';
import { pageQuerySchema } from '../validators/social.validator.js';

// Mounted under /spaces/:spaceId: this space's profile's notifications.
const router = Router({ mergeParams: true });

router.use(loadActingProfile);
router.get('/', validateQuery(pageQuerySchema), notificationController.list);
router.get('/unread-count', notificationController.unreadCount);
router.post('/read', notificationController.markRead);

export default router;
