import { Router } from 'express';
import { photoController } from '../controllers/photo.controller.js';
import { uploadPhoto } from '../middlewares/uploadPhoto.js';
import { validateBody } from '../middlewares/validate.js';
import { uploadPhotoSchema } from '../validators/photo.validator.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

router.post('/', uploadPhoto, validateBody(uploadPhotoSchema), photoController.upload);
router.get('/:id/file', photoController.file);
router.delete('/:id', photoController.remove);

export default router;
