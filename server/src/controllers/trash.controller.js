import { eventService } from '../services/event.service.js';
import { ideaService } from '../services/idea.service.js';
import { mediaService } from '../services/media.service.js';
import { memoryService } from '../services/memory.service.js';
import { photoService } from '../services/photo.service.js';
import { trashService } from '../services/trash.service.js';

/** "Delete forever" for one kind of item. */
const purge = (service) => async (req, res) => {
  await service.purge(req.space, req.params.id, req.user.id);
  res.status(204).end();
};

export const trashController = {
  async list(req, res) {
    res.json(await trashService.list(req.space, req.user.id));
  },

  purgeMemory: purge(memoryService),
  purgeEvent: purge(eventService),
  purgeIdea: purge(ideaService),
  purgePhoto: purge(photoService),
  purgeMedia: purge(mediaService),
};
