import { Router } from 'express';
import { memoryController } from '../controllers/memory.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { createMemorySchema, updateMemorySchema } from '../validators/memory.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', memoryController.list);
router.post('/', validateBody(createMemorySchema), memoryController.create);
router.patch('/:id', validateBody(updateMemorySchema), memoryController.update);
router.delete('/:id', memoryController.remove);

export default router;
