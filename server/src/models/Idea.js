import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export const IDEA_CATEGORIES = Object.freeze(['dates', 'gifts', 'wishes']);

export class Idea extends Model {}

Idea.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    spaceId: { type: DataTypes.UUID, allowNull: false },
    createdBy: { type: DataTypes.UUID, allowNull: true },
    category: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: { isIn: [IDEA_CATEGORIES] },
    },
    text: { type: DataTypes.STRING(500), allowNull: false },
  },
  { sequelize, modelName: 'Idea', tableName: 'ideas', indexes: [{ fields: ['space_id', 'category'] }] },
);
