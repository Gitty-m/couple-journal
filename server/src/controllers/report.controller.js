import { reportService } from '../services/report.service.js';

export const reportController = {
  async create(req, res) {
    await reportService.report(req.viewer, req.body);
    res.status(204).end();
  },
};
