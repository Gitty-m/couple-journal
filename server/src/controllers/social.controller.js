import { engagementService } from '../services/engagement.service.js';
import { PHOTO_SIZES } from '../services/photoStorage.service.js';
import { profileViewService } from '../services/profileView.service.js';
import { socialMemoryService } from '../services/socialMemory.service.js';
import { socialPhotoService } from '../services/socialPhoto.service.js';
import { storyService } from '../services/story.service.js';

// Shared photos can turn private again, so browsers keep them only briefly.
const PHOTO_FILE_OPTIONS = { cacheControl: false, headers: { 'Cache-Control': 'private, max-age=300' } };

/** Public reads: profiles, memories and their photos, as req.viewer may see them (signed in or not). */
export const socialController = {
  async directory(req, res) {
    res.json(await profileViewService.directory(req.viewer, req.query));
  },

  async profile(req, res) {
    res.json(await profileViewService.byHandle(req.viewer, req.params.handle));
  },

  async profileMemories(req, res) {
    res.json(await socialMemoryService.listForProfile(req.viewer, req.params.handle, req.query));
  },

  async profileTagged(req, res) {
    res.json(await socialMemoryService.listTagged(req.viewer, req.params.handle));
  },

  async profileStories(req, res) {
    res.json(await storyService.forProfile(req.viewer, req.params.handle));
  },

  async memory(req, res) {
    res.json(await socialMemoryService.getForViewer(req.viewer, req.params.id));
  },

  async comments(req, res) {
    res.json(await engagementService.comments(req.viewer, req.params.id));
  },

  async photoFile(req, res) {
    const size = Object.hasOwn(PHOTO_SIZES, req.query.size ?? '') ? req.query.size : 'full';
    res.sendFile(await socialPhotoService.filePath(req.viewer, req.params.id, size), PHOTO_FILE_OPTIONS);
  },
};
