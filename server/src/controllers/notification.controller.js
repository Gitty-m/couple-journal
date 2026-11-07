import { notificationService } from '../services/notification.service.js';

export const notificationController = {
  async list(req, res) {
    res.json(await notificationService.list(req.viewer, req.query));
  },

  async unreadCount(req, res) {
    res.json(await notificationService.unreadCount(req.viewer));
  },

  async markRead(req, res) {
    await notificationService.markAllRead(req.viewer);
    res.status(204).end();
  },
};
