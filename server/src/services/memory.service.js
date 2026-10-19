import { Memory } from '../models/index.js';
import { createUserOwnedCrudService } from './userOwnedCrud.service.js';

export const memoryService = createUserOwnedCrudService(Memory, {
  order: [['date', 'DESC'], ['createdAt', 'DESC']],
  notFoundMessage: 'החוויה לא נמצאה',
});
