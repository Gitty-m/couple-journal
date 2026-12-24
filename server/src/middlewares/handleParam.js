import { AppError } from '../utils/AppError.js';

/** Letters, digits, "." and "_", as handles are (HANDLE_PATTERN), with room for older ones. */
const LOOKS_LIKE_A_HANDLE = /^[\p{L}\p{N}._-]{1,60}$/u;

/** For router.param: a @handle in the path that can't be one is a 404, never a database error. */
export function handleParam(_req, _res, next, value) {
  next(LOOKS_LIKE_A_HANDLE.test(value) ? undefined : AppError.notFound());
}
