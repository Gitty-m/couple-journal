import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/**
 * What a user did with a memory, last when. For them alone: no answer to anyone else, their partner included, says it
 * (activity.service.js). viewed: opened its page. saved: their bookmark. shared: brought it to the couple journal.
 * published: let others see it. (Likes are in MemoryLike.)
 */
export class UserMemory extends Model {}

UserMemory.init(
  {
    userId: { type: DataTypes.UUID, primaryKey: true },
    kind: {
      type: DataTypes.STRING(10),
      primaryKey: true,
      validate: { isIn: [['viewed', 'saved', 'shared', 'published']] },
    },
    memoryId: { type: DataTypes.UUID, primaryKey: true },
    at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'UserMemory', tableName: 'user_memories', timestamps: false },
);
