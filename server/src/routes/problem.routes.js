import { Router } from 'express';
import { problemController } from '../controllers/problem.controller.js';
import { problemLimiter } from '../middlewares/rateLimiters.js';
import { validateBody } from '../middlewares/validate.js';
import { problemSchema } from '../validators/problem.validator.js';

// Anyone, signed in or not: the problem may be with signing in.
const router = Router();

router.post('/', problemLimiter, validateBody(problemSchema), problemController.create);

export default router;
