import { Router } from 'express';
import { ideaController } from '../controllers/idea.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { createIdeaSchema } from '../validators/idea.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/suggestions', ideaController.suggestions);
router.get('/', ideaController.list);
router.post('/', validateBody(createIdeaSchema), ideaController.create);
router.delete('/:id', ideaController.remove);

export default router;
