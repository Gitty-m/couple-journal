import { Router } from 'express';
import { z } from 'zod';
import { questionController } from '../controllers/question.controller.js';
import { validateBody } from '../middlewares/validate.js';
import { requiredText } from '../validators/common.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

const answerSchema = z.object({ text: requiredText(1000, 'נא לכתוב תשובה') });

router.get('/today', questionController.today);
router.put('/today', validateBody(answerSchema), questionController.answer);
router.get('/', questionController.history); // earlier days both answered

export default router;
