import { Router } from 'express';
import { photoImportController } from '../controllers/photoImport.controller.js';
import { photoImportLimiter } from '../middlewares/rateLimiters.js';
import { validateBody } from '../middlewares/validate.js';
import { planPhotoImportSchema, savePhotoImportSchema } from '../validators/photo.validator.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

router.post('/plan', photoImportLimiter, validateBody(planPhotoImportSchema), photoImportController.plan);
router.post('/', validateBody(savePhotoImportSchema), photoImportController.save);

export default router;
