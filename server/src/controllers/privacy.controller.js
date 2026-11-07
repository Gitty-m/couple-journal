import { privacyService } from '../services/privacy.service.js';

export const privacyController = {
  async summary(req, res) {
    res.json(await privacyService.summary(req.viewer, req.space));
  },

  async lockdown(req, res) {
    res.json(await privacyService.lockdown(req.viewer, req.space));
  },
};
