import { Memory, Photo, Profile, Story } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { audienceService } from './audience.service.js';
import { photoStorage } from './photoStorage.service.js';
import { PROFILE_INCLUDE, profileService } from './profile.service.js';

/** Whether the viewer may see this photo, by what it belongs to. */
async function canSee(viewer, photo) {
  if (audienceService.isMember(viewer, photo.spaceId)) return true;

  if (photo.purpose === 'avatar') {
    // A profile picture shows wherever the profile appears (comments, tags, notifications).
    const owner = await Profile.findOne({ where: { avatarPhotoId: photo.id }, include: PROFILE_INCLUDE });
    return Boolean(owner) && audienceService.isActive(owner) && !audienceService.isBlocked(viewer, owner.id);
  }
  if (photo.purpose === 'story' && photo.storyId) {
    const story = await Story.findByPk(photo.storyId, {
      include: { model: Profile, as: 'profile', include: PROFILE_INCLUDE },
    });
    return Boolean(story) && audienceService.canSeeStory(viewer, story, story.profile);
  }
  if (photo.memoryId) {
    const memory = await Memory.findByPk(photo.memoryId);
    return (
      Boolean(memory) && audienceService.canSeeMemory(viewer, memory, await profileService.forSpace(memory.spaceId))
    );
  }
  return false;
}

/** Photos outside one's own spaces: served only when what they belong to is visible to the viewer. */
export const socialPhotoService = {
  async filePath(viewer, photoId, size) {
    const photo = await Photo.findByPk(photoId);
    if (!photo || !(await canSee(viewer, photo))) throw AppError.notFound('התמונה לא נמצאה');
    return photoStorage.pathFor(photo.id, size);
  },
};
