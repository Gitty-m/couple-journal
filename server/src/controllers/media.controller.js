import { mediaService } from '../services/media.service.js';

export const mediaController = {
  async upload(req, res) {
    const row = await mediaService.create(req.space, req.user.id, { ...req.media, kind: req.body.kind });
    res.status(201).json({ id: row.id, spaceId: row.spaceId, kind: row.kind, mime: row.mime });
  },

  async staged(req, res) {
    res.json(await mediaService.findWaiting(req.space, req.user.id, req.body.mediaIds));
  },

  /** Played in the page: its own type only, nothing in it can run, and only this browser keeps it, briefly. */
  async file(req, res) {
    const { path, mime } = await mediaService.fileOf(req.space, req.params.id);
    res.sendFile(path, {
      cacheControl: false,
      headers: {
        'Content-Type': mime,
        'Cache-Control': 'private, max-age=600',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Content-Disposition': 'inline',
      },
    });
  },

  async restore(req, res) {
    await mediaService.restore(req.space, req.params.id, req.user.id);
    res.status(204).end();
  },

  async remove(req, res) {
    await mediaService.remove(req.space, req.user.id, req.params.id);
    res.status(204).end();
  },
};
