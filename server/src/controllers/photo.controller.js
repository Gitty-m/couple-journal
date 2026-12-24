import { photoService } from '../services/photo.service.js';
import { PHOTO_SIZES } from '../services/photoStorage.service.js';

// Photo files never change (a new upload gets a new id), so the browser may keep them. Private: they need sign-in.
const FILE_OPTIONS = { cacheControl: false, headers: { 'Cache-Control': 'private, max-age=2592000, immutable' } };

export const photoController = {
  async upload(req, res) {
    res.status(201).json(await photoService.create(req.space, req.user.id, req.image, req.body));
  },

  async staged(req, res) {
    res.json(await photoService.findWaiting(req.space, req.user.id, req.body.photoIds));
  },

  async file(req, res) {
    const size = Object.hasOwn(PHOTO_SIZES, req.query.size ?? '') ? req.query.size : 'full';
    res.sendFile(await photoService.filePath(req.space, req.params.id, size), FILE_OPTIONS);
  },

  async place(req, res) {
    res.json({ place: await photoService.placeName(req.space, req.params.id) });
  },

  async restore(req, res) {
    await photoService.restore(req.space, req.params.id);
    res.status(204).end();
  },

  async remove(req, res) {
    await photoService.remove(req.space, req.user.id, req.params.id);
    res.status(204).end();
  },
};
