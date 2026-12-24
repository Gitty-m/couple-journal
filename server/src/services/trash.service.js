import { eventService } from './event.service.js';
import { memoryService } from './memory.service.js';
import { photoService } from './photo.service.js';

/** What was deleted from a journal and can still be restored (see createTrash in spaceScopedCrud.service.js). */
export const trashService = {
  /** Deleted memories and events, and photos taken out of memories (photoService.setForMemory). */
  async list(space, userId) {
    const [memories, events, photos] = await Promise.all([
      memoryService.listDeleted(space, userId),
      eventService.listDeleted(space, userId),
      memoryService.shownIn(space, userId).then((where) => photoService.listRemoved(where)),
    ]);
    return { memories, events, photos };
  },

  /** Deletes for good whatever has been in the trash for 30 days. */
  async removeExpired() {
    await memoryService.purgeExpired();
    await eventService.purgeExpired();
    await photoService.purgeExpired();
    await memoryService.removeOldVersions();
  },
};
