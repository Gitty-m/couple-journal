import { z } from 'zod';
import { AppError } from '../utils/AppError.js';

function parse(schema, value) {
  const result = schema.safeParse(value ?? {});
  if (!result.success) {
    const details = z.flattenError(result.error).fieldErrors;
    const first = Object.values(details).flat()[0];
    throw AppError.badRequest(first || 'הנתונים שנשלחו אינם תקינים', details);
  }
  return result.data;
}

/**
 * Validates req.body against a zod schema and replaces it with the parsed
 * (trimmed, defaulted, stripped) result.
 */
export const validateBody = (schema) => (req, _res, next) => {
  req.body = parse(schema, req.body);
  next();
};

/** Same for the query string. Express 5's req.query is a getter, so the parsed result shadows it. */
export const validateQuery = (schema) => (req, _res, next) => {
  Object.defineProperty(req, 'query', { value: parse(schema, req.query), writable: true, enumerable: true });
  next();
};
