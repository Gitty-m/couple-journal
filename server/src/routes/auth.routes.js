import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { validateBody } from '../middlewares/validate.js';
import {
  accountGuessLimiter,
  authLimiter,
  recoveryGuessLimiter,
  takenEmailLimiter,
} from '../middlewares/rateLimiters.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { registerSchema, loginSchema, googleSchema, recoverSchema } from '../validators/auth.validator.js';

const router = Router();
router.param('sessionId', uuidParam);

router.get('/config', authController.config);
router.post('/register', authLimiter, takenEmailLimiter, validateBody(registerSchema), authController.register);
router.post('/login', authLimiter, validateBody(loginSchema), accountGuessLimiter, authController.login);
router.post('/google', authLimiter, validateBody(googleSchema), authController.google);
router.post('/recover', authLimiter, validateBody(recoverSchema), recoveryGuessLimiter, authController.recover);
router.post('/logout', authController.logout);
router.post('/logout-everywhere', requireAuth, authController.logoutEverywhere);
router.get('/sessions', requireAuth, authController.sessions); // the account's signed-in devices
router.delete('/sessions/:sessionId', requireAuth, authController.endSession);

export default router;
