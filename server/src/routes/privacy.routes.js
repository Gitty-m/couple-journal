import { Router } from 'express';
import { privacyController } from '../controllers/privacy.controller.js';
import { loadActingProfile } from '../middlewares/viewer.js';

// Mounted under /spaces/:spaceId: the privacy center of this space's profile.
const router = Router({ mergeParams: true });

router.use(loadActingProfile);
router.get('/', privacyController.summary);
router.post('/lockdown', privacyController.lockdown);

export default router;
