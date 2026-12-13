import { Memory, Photo } from '../models/index.js';
import { PHOTO_ORDER } from '../models/Photo.js';
import { uuid } from '../validators/common.js';
import { audienceService } from './audience.service.js';
import { profileService } from './profile.service.js';

const EXCERPT_LENGTH = 140;

const imagePath = (photoId) => (photoId ? `/api/social/photos/${photoId}/file?size=thumb` : null);

/** The start of a text, on one line. Counted by whole characters, so an emoji is never cut in half. */
function excerpt(text) {
  const characters = [...text.replace(/\s+/g, ' ').trim()];
  if (characters.length <= EXCERPT_LENGTH) return characters.join('');
  return `${characters.slice(0, EXCERPT_LENGTH).join('').trimEnd()}…`;
}

const formatDate = (isoDate) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('he-IL', { dateStyle: 'long', timeZone: 'UTC' });

async function memoryPreview(id) {
  if (!uuid.safeParse(id).success) return null;
  const memory = await Memory.findByPk(id);
  const owner = memory && (await profileService.forSpace(memory.spaceId));
  if (!memory || !audienceService.canSeeMemory(audienceService.anonymous(), memory, owner)) return null;
  // A public memory of a profile that went private still opens by its link, but nothing about it is advertised.
  const indexable = audienceService.isListed(memory, owner);
  if (memory.visibility === 'public' && !indexable) return null;

  const cover = await Photo.findOne({ where: { memoryId: memory.id }, order: PHOTO_ORDER, attributes: ['id'] });
  return {
    title: memory.title,
    description: [formatDate(memory.date), memory.place, excerpt(memory.text)].filter(Boolean).join(' · '),
    imagePath: imagePath(cover?.id),
    indexable,
  };
}

async function profilePreview(handle) {
  const profile = await profileService.findByHandle(handle);
  if (!profile || !audienceService.canSeeProfile(audienceService.anonymous(), profile)) return null;
  return {
    title: profile.displayName,
    description: excerpt(profile.bio),
    imagePath: imagePath(profile.avatarPhotoId),
    indexable: true,
  };
}

const PAGES = [
  [/^\/m\/([^/]+)\/?$/, memoryPreview],
  [/^\/u\/([^/]+)\/?$/, profilePreview],
];

/**
 * What a shared link shows in a messaging app: what a visitor who isn't signed in may see there, whoever asks.
 * Null for every other page, and the same null for something private and for something that doesn't exist.
 */
export const sharePreviewService = {
  /** { title, description, imagePath, indexable }: `indexable` when search engines may list it. */
  async previewFor(path) {
    for (const [pattern, preview] of PAGES) {
      const match = pattern.exec(path);
      if (match) return preview(match[1]);
    }
    return null;
  },
};
