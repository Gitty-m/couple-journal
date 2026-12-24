import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { validateBody } from '../middlewares/validate.js';
import { accountGuessLimiter, authLimiter } from '../middlewares/rateLimiters.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { registerSchema, loginSchema, googleSchema } from '../validators/auth.validator.js';

const router = Router();

router.get('/config', authController.config);
router.post('/register', authLimiter, validateBody(registerSchema), authController.register);
router.post('/login', authLimiter, validateBody(loginSchema), accountGuessLimiter, authController.login);
router.post('/google', authLimiter, validateBody(googleSchema), authController.google);
router.post('/logout', authController.logout);
router.post('/logout-everywhere', requireAuth, authController.logoutEverywhere);

export default router;
