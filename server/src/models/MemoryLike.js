import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class MemoryLike extends Model {}

MemoryLike.init(
  {
    profileId: { type: DataTypes.UUID, primaryKey: true },
    memoryId: { type: DataTypes.UUID, primaryKey: true },
  },
  { sequelize, modelName: 'MemoryLike', tableName: 'memory_likes', updatedAt: false },
);
