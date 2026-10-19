import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { updateProfileSchema } from '../validators/user.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/me', userController.getMe);
router.patch('/me', validateBody(updateProfileSchema), userController.updateMe);

export default router;
