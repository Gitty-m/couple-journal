import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { authLimiter, exportLimiter } from '../middlewares/rateLimiters.js';
import { changePasswordSchema, deleteAccountSchema } from '../validators/auth.validator.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';
import activityRoutes from './activity.routes.js';
import { updateProfileSchema } from '../validators/user.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/me', userController.getMe);
router.get('/me/export', exportLimiter, userController.exportData);
router.get('/me/export/summary', userController.exportSummary);
router.use('/me/activity', activityRoutes);
router.patch('/me', validateBody(updateProfileSchema), userController.updateMe);
// Guessing the current password through here counts like logins do.
router.put('/me/password', authLimiter, validateBody(changePasswordSchema), userController.changePassword);
// Deleting the account asks for the password (or the email, for Google only): guessing it counts like logins do.
router.delete('/me', authLimiter, validateBody(deleteAccountSchema), userController.deleteMe);

export default router;
