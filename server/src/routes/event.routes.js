import { Router } from 'express';
import { eventController } from '../controllers/event.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { createEventSchema, updateEventSchema } from '../validators/event.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', eventController.list);
router.post('/', validateBody(createEventSchema), eventController.create);
router.patch('/:id', validateBody(updateEventSchema), eventController.update);
router.delete('/:id', eventController.remove);

export default router;
