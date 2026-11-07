import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class MemoryComment extends Model {}

MemoryComment.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    memoryId: { type: DataTypes.UUID, allowNull: false },
    profileId: { type: DataTypes.UUID, allowNull: false },
    text: { type: DataTypes.STRING(500), allowNull: false },
  },
  { sequelize, modelName: 'MemoryComment', tableName: 'memory_comments', indexes: [{ fields: ['memory_id'] }] },
);
