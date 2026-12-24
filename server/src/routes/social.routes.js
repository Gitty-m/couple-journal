import { Router } from 'express';
import { socialController } from '../controllers/social.controller.js';
import { optionalAuth } from '../middlewares/optionalAuth.js';
import { socialReadLimiter } from '../middlewares/rateLimiters.js';
import { requireFeature } from '../middlewares/requireFeature.js';
import { handleParam } from '../middlewares/handleParam.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { validateQuery } from '../middlewares/validate.js';
import { resolveViewer } from '../middlewares/viewer.js';
import { directoryQuerySchema, pageQuerySchema, viewerQuerySchema } from '../validators/social.validator.js';

// Public reads. Anyone may call them (shared links work without an account); what they return depends on
// who's looking (audience.service.js). Signed-in users pass ?as=<spaceId> to look as one of their profiles.
const router = Router();

router.use(socialReadLimiter);
router.use(optionalAuth, validateQuery(viewerQuerySchema), resolveViewer);
router.param('id', uuidParam);
router.param('handle', handleParam);

router.get('/profiles', requireFeature('explore'), validateQuery(directoryQuerySchema), socialController.directory);
router.get('/profiles/:handle', socialController.profile);
router.get('/profiles/:handle/memories', validateQuery(pageQuerySchema), socialController.profileMemories);
router.get('/profiles/:handle/tagged', requireFeature('tags'), socialController.profileTagged);
router.get('/profiles/:handle/stories', requireFeature('stories'), socialController.profileStories);
router.get('/memories/:id', socialController.memory);
router.get('/memories/:id/comments', socialController.comments);
router.get('/photos/:id/file', socialController.photoFile);

export default router;
