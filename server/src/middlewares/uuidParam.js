import { AppError } from '../utils/AppError.js';
import { uuid } from '../validators/common.js';

/** For router.param: an id in the path that isn't a UUID can't exist, so it's a 404 (never a database error). */
export function uuidParam(_req, _res, next, value) {
  next(uuid.safeParse(value).success ? undefined : AppError.notFound());
}
