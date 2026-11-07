import { profileViewService } from '../services/profileView.service.js';

/** The acting space's own profile (req.profile, see loadActingProfile). */
export const profileController = {
  async get(req, res) {
    res.json(await profileViewService.own(req.viewer));
  },

  async update(req, res) {
    res.json(await profileViewService.updateOwn(req.viewer, req.body));
  },

  async setAvatar(req, res) {
    const images = { full: req.files?.photo?.[0]?.buffer, thumb: req.files?.thumb?.[0]?.buffer };
    const meta = { width: req.body.width, height: req.body.height };
    res.json(await profileViewService.setOwnAvatar(req.viewer, req.space, req.user.id, images, meta));
  },

  async removeAvatar(req, res) {
    res.json(await profileViewService.removeOwnAvatar(req.viewer));
  },

  async checkHandle(req, res) {
    res.json(await profileViewService.checkHandle(req.viewer, req.query.handle));
  },
};
