import { eventService } from './event.service.js';
import { memoryService } from './memory.service.js';

/** What was deleted from a journal and can still be restored (see createTrash in spaceScopedCrud.service.js). */
export const trashService = {
  async list(space, userId) {
    const [memories, events] = await Promise.all([
      memoryService.listDeleted(space, userId),
      eventService.listDeleted(space, userId),
    ]);
    return { memories, events };
  },

  /** Deletes for good whatever has been in the trash for 30 days. */
  async removeExpired() {
    await memoryService.purgeExpired();
    await eventService.purgeExpired();
  },
};
