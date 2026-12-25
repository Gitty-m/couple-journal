import { Router } from 'express';
import { spaceController } from '../controllers/space.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { requireFeature } from '../middlewares/requireFeature.js';
import { journalWriteLimiter } from '../middlewares/rateLimiters.js';
import { roomToWrite } from '../middlewares/roomToWrite.js';
import { requireSpaceMember } from '../middlewares/requireSpaceMember.js';
import eventRoutes from './event.routes.js';
import memoryRoutes from './memory.routes.js';
import ideaRoutes from './idea.routes.js';
import photoRoutes from './photo.routes.js';
import mediaRoutes from './media.routes.js';
import photoImportRoutes from './photoImport.routes.js';
import trashRoutes from './trash.routes.js';
import newsRoutes from './news.routes.js';
import questionRoutes from './question.routes.js';
import profileRoutes from './profile.routes.js';
import feedRoutes from './feed.routes.js';
import followRoutes from './follow.routes.js';
import likeRoutes from './like.routes.js';
import commentRoutes from './comment.routes.js';
import tagRoutes from './tag.routes.js';
import storyRoutes from './story.routes.js';
import notificationRoutes from './notification.routes.js';
import blockRoutes from './block.routes.js';
import privacyRoutes from './privacy.routes.js';
import reportRoutes from './report.routes.js';

const router = Router();

router.use(requireAuth);
router.get('/', spaceController.list);

router.use('/:spaceId', requireSpaceMember);
router.use('/:spaceId/events', journalWriteLimiter, roomToWrite, eventRoutes);
router.use('/:spaceId/memories', journalWriteLimiter, roomToWrite, memoryRoutes);
router.use('/:spaceId/ideas', journalWriteLimiter, roomToWrite, ideaRoutes);
router.use('/:spaceId/photos', photoRoutes);
router.use('/:spaceId/media', mediaRoutes);
router.use('/:spaceId/photo-import', photoImportRoutes);
router.use('/:spaceId/trash', trashRoutes);
router.use('/:spaceId/news', newsRoutes);
router.use('/:spaceId/questions', journalWriteLimiter, questionRoutes);

// Social: each journal acts as its profile ("שלי" personal, "שלנו" couple)
router.use('/:spaceId/profile', profileRoutes);
router.use('/:spaceId/feed', feedRoutes);
router.use('/:spaceId/follows', followRoutes);
router.use('/:spaceId/likes', likeRoutes);
router.use('/:spaceId/comments', commentRoutes);
router.use('/:spaceId/tags', requireFeature('tags'), tagRoutes);
router.use('/:spaceId/stories', requireFeature('stories'), storyRoutes);
router.use('/:spaceId/notifications', notificationRoutes);
router.use('/:spaceId/blocks', blockRoutes);
router.use('/:spaceId/privacy', privacyRoutes);
router.use('/:spaceId/reports', reportRoutes);

export default router;
