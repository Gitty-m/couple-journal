import { pipeline } from 'node:stream/promises';
import { dataExportService } from '../services/dataExport.service.js';
import { userService } from '../services/user.service.js';

export const userController = {
  getMe(req, res) {
    res.json({ user: req.user });
  },

  async exportSummary(req, res) {
    res.json(await dataExportService.summary(req.user));
  },

  async exportData(req, res) {
    const { stream, done } = await dataExportService.create(req.user);
    const day = new Date().toISOString().slice(0, 10);
    res.attachment(`couple-journal-${day}.zip`).type('zip').set('Cache-Control', 'private, no-store');
    try {
      await pipeline(stream, res);
    } catch (err) {
      // It's on its way already, so the only way to say it's not whole is to cut it off (pipeline did)
      if (err.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('Export stopped:', err);
    } finally {
      done();
    }
  },

  async updateMe(req, res) {
    const user = await userService.updateProfile(req.user, req.body);
    res.json({ user });
  },
};
