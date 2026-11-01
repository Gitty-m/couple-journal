import { Router } from 'express';
import { ideaController } from '../controllers/idea.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

router.use(requireAuth);
router.get('/', ideaController.suggestions);

export default router;
