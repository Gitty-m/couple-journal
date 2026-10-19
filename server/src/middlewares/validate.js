import { AppError } from '../utils/AppError.js';

/**
 * Validates req.body against a zod schema and replaces it with the parsed
 * (trimmed, defaulted, stripped) result.
 */
export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const details = result.error.flatten().fieldErrors;
    const first = Object.values(details).flat()[0];
    throw AppError.badRequest(first || 'הנתונים שנשלחו אינם תקינים', details);
  }
  req.body = result.data;
  next();
};
