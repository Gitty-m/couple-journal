import { audienceService } from '../services/audience.service.js';
import { profileService } from '../services/profile.service.js';
import { spaceService } from '../services/space.service.js';

/**
 * Social writes under /spaces/:spaceId act as that space's profile (created on first use).
 * Sets req.profile and req.viewer. Runs after requireSpaceMember.
 */
export async function loadActingProfile(req, _res, next) {
  req.profile = await profileService.getOrCreateForSpace(req.space, req.user.id);
  req.viewer = await audienceService.viewerFor(req.user, req.profile);
  next();
}

/**
 * Public reads (/social) work for anyone. A signed-in user may say which of their profiles is looking
 * (?as=<spaceId>) for likes, follows and blocks; an unknown or foreign space just means "no profile".
 * Runs after optionalAuth and validateQuery(viewerQuerySchema).
 */
export async function resolveViewer(req, _res, next) {
  if (!req.user) {
    req.viewer = audienceService.anonymous();
    return next();
  }
  let profile = null;
  if (req.query.as) {
    const space = await spaceService.getForMember(req.user.id, req.query.as).catch(() => null);
    profile = space && (await profileService.forSpace(space.id));
  }
  req.viewer = await audienceService.viewerFor(req.user, profile);
  next();
}
