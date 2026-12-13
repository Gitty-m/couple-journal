import { Router } from 'express';
import { profileController } from '../controllers/profile.controller.js';
import { photoUploadLimiter } from '../middlewares/rateLimiters.js';
import { uploadPhoto } from '../middlewares/uploadPhoto.js';
import { validateBody, validateQuery } from '../middlewares/validate.js';
import { loadActingProfile } from '../middlewares/viewer.js';
import { uploadPhotoSchema } from '../validators/photo.validator.js';
import { handleQuerySchema, updateProfileSchema } from '../validators/profile.validator.js';

// Mounted under /spaces/:spaceId: the space's own profile.
const router = Router({ mergeParams: true });

router.use(loadActingProfile);
router.get('/', profileController.get);
router.patch('/', validateBody(updateProfileSchema), profileController.update);
router.get('/handle-check', validateQuery(handleQuerySchema), profileController.checkHandle);
router.put('/avatar', photoUploadLimiter, uploadPhoto, validateBody(uploadPhotoSchema), profileController.setAvatar);
router.delete('/avatar', profileController.removeAvatar);

export default router;
