import { Memory } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { audienceService } from './audience.service.js';
import { profileService } from './profile.service.js';

/**
 * A memory by its id, only if `viewer` may see it (and so open, like or comment on it), with its journal's profile:
 * { memory, owner }. Anything else is "not found", so a memory one may not see looks like one that doesn't exist.
 * Who may see what is audienceService.canSeeMemory's rule; this is the one way to load a memory by it.
 */
export async function findVisibleMemory(viewer, memoryId) {
  const memory = await Memory.findByPk(memoryId);
  const owner = memory && (await profileService.forSpace(memory.spaceId));
  if (!memory || !audienceService.canSeeMemory(viewer, memory, owner)) throw AppError.notFound('החוויה לא נמצאה');
  return { memory, owner };
}
