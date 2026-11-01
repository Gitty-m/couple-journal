import { memoryService } from '../services/memory.service.js';
import { createSpaceScopedCrudController } from './spaceScopedCrud.controller.js';

export const memoryController = createSpaceScopedCrudController(memoryService);
