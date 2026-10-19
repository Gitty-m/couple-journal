import { memoryService } from '../services/memory.service.js';
import { createUserOwnedCrudController } from './userOwnedCrud.controller.js';

export const memoryController = createUserOwnedCrudController(memoryService);
