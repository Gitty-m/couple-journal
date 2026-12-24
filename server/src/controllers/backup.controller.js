import { isOnThisComputer } from '../middlewares/onThisComputer.js';
import { backupService } from '../services/backup.service.js';
import { AppError } from '../utils/AppError.js';

export const backupController = {
  async status(req, res) {
    res.json({ ...(await backupService.status()), canChoose: isOnThisComputer(req) });
  },

  async drives(_req, res) {
    res.json({ drives: await backupService.drives() });
  },

  async chooseDrive(req, res) {
    let dir;
    try {
      dir = await backupService.chooseDrive(req.body.drive);
    } catch (err) {
      console.error('Backup to the chosen drive failed:', err);
      throw AppError.badRequest('לא הצלחנו לשמור גיבוי בכונן הזה. אולי הוא מלא, או שאין הרשאה לכתוב בו');
    }
    if (!dir) throw AppError.badRequest('הכונן הזה לא נמצא. אולי הוא נותק');
    res.json({ ...(await backupService.status()), canChoose: true });
  },

  async forgetDrive(_req, res) {
    await backupService.forgetDrive();
    res.json({ ...(await backupService.status()), canChoose: true });
  },
};
