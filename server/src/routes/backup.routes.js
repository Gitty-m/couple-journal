import { Router } from 'express';
import { backupController } from '../controllers/backup.controller.js';
import { onThisComputer } from '../middlewares/onThisComputer.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validateBody } from '../middlewares/validate.js';
import { backupDriveSchema } from '../validators/backup.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/status', backupController.status); // when the last backup was made, and where
// Which drive the daily backups go to: chosen at the computer itself, among its drives.
router.get('/drives', onThisComputer, backupController.drives);
router.put('/drive', onThisComputer, validateBody(backupDriveSchema), backupController.chooseDrive);
router.delete('/drive', onThisComputer, backupController.forgetDrive); // back to the computer's own folder

export default router;
