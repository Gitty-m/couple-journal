import { eventService } from './event.service.js';
import { ideaService } from './idea.service.js';
import { mediaService } from './media.service.js';
import { memoryService } from './memory.service.js';
import { photoService } from './photo.service.js';

/** What was deleted from a journal and can still be restored (see createTrash in spaceScopedCrud.service.js). */
export const trashService = {
  /** Deleted memories, events and ideas, and photos, recordings and videos taken out of memories. */
  async list(space, userId) {
    const shownIn = await memoryService.shownIn(space, userId);
    const [memories, events, ideas, photos, media] = await Promise.all([
      memoryService.listDeleted(space, userId),
      eventService.listDeleted(space, userId),
      ideaService.listDeleted(space, userId),
      photoService.listRemoved(shownIn),
      mediaService.listRemoved(shownIn),
    ]);
    return { memories, events, ideas, photos, media };
  },

  /** Deletes for good whatever has been in the trash for 30 days. */
  async removeExpired() {
    await memoryService.purgeExpired();
    await eventService.purgeExpired();
    await ideaService.purgeExpired();
    await photoService.purgeExpired();
    await mediaService.purgeExpired();
    await memoryService.removeOldVersions();
  },
};
