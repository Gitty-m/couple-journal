import { Router } from 'express';
import { backupController } from '../controllers/backup.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

router.use(requireAuth);
router.get('/status', backupController.status); // when the last backup was made, and where

export default router;
