import { Router } from 'express';
import { eventController } from '../controllers/event.controller.js';
import { uuidParam } from '../middlewares/uuidParam.js';
import { validateBody } from '../middlewares/validate.js';
import { createEventSchema, updateEventSchema } from '../validators/event.validator.js';
import { moveToSpaceSchema } from '../validators/space.validator.js';

// Mounted under /spaces/:spaceId, which already checked auth and membership.
const router = Router({ mergeParams: true });

router.param('id', uuidParam);

router.get('/', eventController.list);
router.post('/', validateBody(createEventSchema), eventController.create);
router.patch('/:id', validateBody(updateEventSchema), eventController.update);
router.delete('/:id', eventController.remove); // to the trash
router.post('/:id/restore', eventController.restore);
router.post('/:id/dismiss-recap', eventController.dismissRecap); // no more "how was it?"
router.post('/:id/move', validateBody(moveToSpaceSchema), eventController.move);

export default router;
