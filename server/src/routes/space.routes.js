import { Router } from 'express';
import { spaceController } from '../controllers/space.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { requireSpaceMember } from '../middlewares/requireSpaceMember.js';
import eventRoutes from './event.routes.js';
import memoryRoutes from './memory.routes.js';
import ideaRoutes from './idea.routes.js';
import photoRoutes from './photo.routes.js';
import photoImportRoutes from './photoImport.routes.js';

const router = Router();

router.use(requireAuth);
router.get('/', spaceController.list);

router.use('/:spaceId', requireSpaceMember);
router.use('/:spaceId/events', eventRoutes);
router.use('/:spaceId/memories', memoryRoutes);
router.use('/:spaceId/ideas', ideaRoutes);
router.use('/:spaceId/photos', photoRoutes);
router.use('/:spaceId/photo-import', photoImportRoutes);

export default router;
