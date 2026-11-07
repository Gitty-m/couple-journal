import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** A profile following another one: the followee's public memories and stories reach the follower's feed. */
export class Follow extends Model {}

Follow.init(
  {
    followerProfileId: { type: DataTypes.UUID, primaryKey: true },
    followeeProfileId: { type: DataTypes.UUID, primaryKey: true },
  },
  { sequelize, modelName: 'Follow', tableName: 'follows', updatedAt: false },
);
