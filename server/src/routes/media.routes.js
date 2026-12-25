import { Router } from 'express';
import { mediaController } from '../controllers/media.controller.js';
import { photoUploadLimiter } from '../middlewares/rateLimiters.js';
import { roomToUpload } from '../middlewares/roomToUpload.js';
import { uploadMedia } from '../middlewares/uploadMedia.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { validateBody } from '../middlewares/validate.js';
import { MAX_MEMORY_MEDIA } from '../services/media.service.js';
import { stagedMediaSchema } from '../validators/media.validator.js';

// A memory's voice recordings and videos. Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

router.param('id', uuidParam);

// multipart: file, kind (audio | video). As many together as one memory may hold.
router.post('/', photoUploadLimiter, roomToUpload({ atOnce: MAX_MEMORY_MEDIA }), uploadMedia, mediaController.upload);
router.post('/staged', validateBody(stagedMediaSchema), mediaController.staged); // which still wait to be saved
router.get('/:id/file', mediaController.file);
router.delete('/:id', mediaController.remove); // only one not saved into a memory yet
router.post('/:id/restore', mediaController.restore); // from the trash, back into its memory

export default router;
