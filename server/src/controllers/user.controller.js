import { pipeline } from 'node:stream/promises';
import { authService } from '../services/auth.service.js';
import { dataExportService } from '../services/dataExport.service.js';
import { clearAuthCookie, setAuthCookie } from '../utils/authCookie.js';
import { rememberDevice } from '../utils/deviceCookie.js';
import { accountDeletionService } from '../services/accountDeletion.service.js';
import { recoveryService } from '../services/recovery.service.js';
import { restoreService } from '../services/restore.service.js';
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

  /** Every other session ends; this device gets a new one, so it stays signed in. */
  async changePassword(req, res) {
    const user = await authService.changePassword(req.user, req.body);
    setAuthCookie(res, await authService.issueToken(user, req.get('user-agent')));
    rememberDevice(req, res, user);
    res.status(204).end();
  },

  /** The code is in this answer only: it isn't kept anywhere it could be read again. */
  async makeRecoveryCode(req, res) {
    res.set('Cache-Control', 'no-store');
    res.status(201).json({ code: await recoveryService.make(req.user, req.body) });
  },

  async removeRecoveryCode(req, res) {
    await recoveryService.remove(req.user);
    res.status(204).end();
  },

  /** { memories, photos, events, ideas, alreadyThere, skipped, missingPhotos, media, missingMedia, waiting, noCouple, full } */
  async restore(req, res) {
    res.json(await restoreService.restore(req.user, req.archive, { coupleInto: req.query.coupleInto }));
  },

  async deletionPreview(req, res) {
    res.json(await accountDeletionService.preview(req.user));
  },

  async deleteMe(req, res) {
    await accountDeletionService.remove(req.user, req.body);
    clearAuthCookie(res);
    res.status(204).end();
  },

  async updateMe(req, res) {
    const user = await userService.updateProfile(req.user, req.body);
    res.json({ user });
  },
};
