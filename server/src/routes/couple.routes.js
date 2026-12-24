import { Router } from 'express';
import { coupleController } from '../controllers/couple.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { authLimiter } from '../middlewares/rateLimiters.js';
import { joinCoupleSchema, updateCoupleSchema } from '../validators/couple.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/invite', coupleController.getInvite);
router.post('/invite', coupleController.createInvite);
router.delete('/invite', coupleController.cancelInvite);
router.post('/join', authLimiter, validateBody(joinCoupleSchema), coupleController.join);
router.patch('/', validateBody(updateCoupleSchema), coupleController.update);
router.delete('/', coupleController.disconnect);
router.get('/ended', coupleController.ended); // disconnected in the last 30 days: still there to download a copy of

export default router;
