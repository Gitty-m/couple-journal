import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** A profile blocking another one. It works both ways: neither sees, follows, tags or comments on the other. */
export class Block extends Model {}

Block.init(
  {
    blockerProfileId: { type: DataTypes.UUID, primaryKey: true },
    blockedProfileId: { type: DataTypes.UUID, primaryKey: true },
  },
  { sequelize, modelName: 'Block', tableName: 'blocks', updatedAt: false },
);
