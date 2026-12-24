import { isOnThisComputer } from '../middlewares/onThisComputer.js';
import { backupService } from '../services/backup.service.js';
import { AppError } from '../utils/AppError.js';

export const backupController = {
  /**
   * Where the backups are, and how that drive is, belong to whoever runs the computer: only someone at the computer
   * itself is told. Anyone else (a phone, someone else's account) learns only whether a backup was made, and when.
   */
  async status(req, res) {
    const status = await backupService.status();
    if (isOnThisComputer(req)) return res.json({ ...status, canChoose: true });
    res.json({ supported: status.supported, latestAt: status.latestAt, canChoose: false });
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
