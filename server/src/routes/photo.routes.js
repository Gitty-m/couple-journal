import { Router } from 'express';
import { photoController } from '../controllers/photo.controller.js';
import { photoUploadLimiter } from '../middlewares/rateLimiters.js';
import { uploadPhoto } from '../middlewares/uploadPhoto.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { validateBody } from '../middlewares/validate.js';
import { stagedPhotosSchema, uploadPhotoSchema } from '../validators/photo.validator.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

router.param('id', uuidParam);

router.post('/', photoUploadLimiter, uploadPhoto, validateBody(uploadPhotoSchema), photoController.upload);
router.post('/staged', validateBody(stagedPhotosSchema), photoController.staged); // which still wait to be saved
router.get('/:id/file', photoController.file);
router.get('/:id/place', photoController.place);
router.delete('/:id', photoController.remove);
router.post('/:id/restore', photoController.restore); // from the trash, back into its memory

export default router;
