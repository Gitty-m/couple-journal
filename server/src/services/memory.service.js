import { Memory, Photo } from '../models/index.js';
import { createSpaceScopedCrudService } from './spaceScopedCrud.service.js';
import { photoService } from './photo.service.js';

const crud = createSpaceScopedCrudService(Memory, {
  order: [
    ['date', 'DESC'],
    ['createdAt', 'DESC'],
    [{ model: Photo, as: 'photos' }, 'takenAt', 'ASC'],
  ],
  include: [{ model: Photo, as: 'photos', attributes: ['id', 'spaceId', 'width', 'height', 'takenAt'] }],
  notFoundMessage: 'החוויה לא נמצאה',
});

/** Memories carry their photos: deleting a memory deletes its photos, and sharing it moves them along. */
export const memoryService = {
  ...crud,

  async remove(space, id) {
    const memory = await crud.find(space, id);
    await photoService.removeForMemory(memory.id);
    await memory.destroy();
  },

  async move(userId, space, id, targetSpaceId) {
    const memory = await crud.move(userId, space, id, targetSpaceId);
    await Photo.update({ spaceId: memory.spaceId }, { where: { memoryId: memory.id } });
    return memory;
  },
};
