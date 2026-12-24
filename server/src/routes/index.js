import { Router } from 'express';
import { clientPageService } from '../services/clientPage.service.js';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import spaceRoutes from './space.routes.js';
import coupleRoutes from './couple.routes.js';
import ideaSuggestionRoutes from './ideaSuggestion.routes.js';
import socialRoutes from './social.routes.js';
import problemRoutes from './problem.routes.js';
import backupRoutes from './backup.routes.js';
import pushRoutes from './push.routes.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok' }));
// The version of the app this server gives out, so one that is open can tell that there is a newer one.
router.get('/version', async (_req, res) => res.json({ version: await clientPageService.version() }));

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/spaces', spaceRoutes); // content and social actions live under /spaces/:spaceId
router.use('/couple', coupleRoutes);
router.use('/idea-suggestions', ideaSuggestionRoutes);
router.use('/social', socialRoutes); // public reads: profiles, shared memories, their photos
router.use('/problems', problemRoutes);
router.use('/backups', backupRoutes);
router.use('/push', pushRoutes); // reminders on the phone

export default router;
