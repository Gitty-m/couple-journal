import { z } from 'zod';
import { REPORT_REASONS, REPORT_TARGETS } from '../models/Report.js';
import { uuid } from './common.js';

export const reportSchema = z.object({
  targetType: z.enum(REPORT_TARGETS),
  targetId: uuid,
  reason: z.enum(REPORT_REASONS, { errorMap: () => ({ message: 'נא לבחור סיבה' }) }),
  note: z.string().trim().max(500, 'ההערה ארוכה מדי').default(''),
});
