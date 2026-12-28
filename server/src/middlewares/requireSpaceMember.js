import { AppError } from '../utils/AppError.js';
import { uuid } from '../validators/common.js';
import { spaceService } from '../services/space.service.js';

/** Loads the space in :spaceId onto req.space if the signed-in user is a member, or rejects with 404. */
export async function requireSpaceMember(req, _res, next) {
  if (!uuid.safeParse(req.params.spaceId).success)
    throw AppError.notFound('היומן הזה לא פתוח אצלך. אם הוא נותק עכשיו, צריך לרענן את הדף');

  req.space = await spaceService.getForMember(req.user.id, req.params.spaceId);
  next();
}
