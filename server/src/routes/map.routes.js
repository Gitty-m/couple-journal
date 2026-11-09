import { Router } from 'express';
import { mapController } from '../controllers/map.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { mapTileLimiter } from '../middlewares/rateLimiters.js';

const router = Router();

// The photo map's background. Signed in only, so the server isn't a free map for everyone.
router.use(requireAuth);
router.get('/tiles/:z/:x/:y', mapTileLimiter, mapController.tile);

export default router;
