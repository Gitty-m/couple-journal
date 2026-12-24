import { Router } from 'express';
import { pushController } from '../controllers/push.controller.js';
import { pushTestLimiter } from '../middlewares/rateLimiters.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { partnerNewsSchema, subscribeSchema, unsubscribeSchema } from '../validators/push.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/key', pushController.key); // the server's public key, which the browser subscribes with
router.post('/subscriptions', validateBody(subscribeSchema), pushController.subscribe); // this browser gets reminders
router.delete('/subscriptions', validateBody(unsubscribeSchema), pushController.unsubscribe); // and no longer
router.post('/test', pushTestLimiter, pushController.test);
// This browser also hears when the partner adds something (it has reminders on already)
router.post('/subscriptions/partner-news', validateBody(unsubscribeSchema), pushController.partnerNews);
router.put('/subscriptions/partner-news', validateBody(partnerNewsSchema), pushController.setPartnerNews);

export default router;
