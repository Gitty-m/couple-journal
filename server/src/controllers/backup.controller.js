import { backupService } from '../services/backup.service.js';

export const backupController = {
  async status(_req, res) {
    res.json(await backupService.status());
  },
};
