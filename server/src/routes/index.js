import { Router } from 'express';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import spaceRoutes from './space.routes.js';
import coupleRoutes from './couple.routes.js';
import ideaSuggestionRoutes from './ideaSuggestion.routes.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok' }));

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/spaces', spaceRoutes); // events, memories and ideas live under /spaces/:spaceId
router.use('/couple', coupleRoutes);
router.use('/idea-suggestions', ideaSuggestionRoutes);

export default router;
