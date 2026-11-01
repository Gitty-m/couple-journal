import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class SpaceMember extends Model {}

SpaceMember.init(
  {
    spaceId: { type: DataTypes.UUID, primaryKey: true },
    userId: { type: DataTypes.UUID, primaryKey: true },
  },
  { sequelize, modelName: 'SpaceMember', tableName: 'space_members', indexes: [{ fields: ['user_id'] }] },
);
