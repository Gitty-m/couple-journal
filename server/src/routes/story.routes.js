import { Router } from 'express';
import { storyController } from '../controllers/story.controller.js';
import { photoUploadLimiter, socialWriteLimiter } from '../middlewares/rateLimiters.js';
import { uploadPhoto } from '../middlewares/uploadPhoto.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { validateBody } from '../middlewares/validate.js';
import { loadActingProfile } from '../middlewares/viewer.js';
import { createStorySchema } from '../validators/story.validator.js';

// Mounted under /spaces/:spaceId: the stories bar as this space's profile sees it, and its own stories.
const router = Router({ mergeParams: true });

router.use(loadActingProfile);
router.param('id', uuidParam);

router.get('/', storyController.feed);
router.post(
  '/',
  socialWriteLimiter,
  photoUploadLimiter,
  uploadPhoto,
  validateBody(createStorySchema),
  storyController.create,
);
router.post('/:id/views', storyController.view);
router.delete('/:id', storyController.remove);

export default router;
