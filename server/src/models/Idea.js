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
    deletedBy: { type: DataTypes.UUID, allowNull: true },
    // The browser's own id for it: sent again because the answer was lost, it is the same one.
    clientKey: { type: DataTypes.UUID, allowNull: true },
    // When its writer brought it here from their own journal (crud.move); null: it was written here.
    sharedAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: 'Idea',
    tableName: 'ideas',
    // Deleting one moves it to the trash, as memories and events: the row stays, with `deletedAt` (`paranoid`).
    paranoid: true,
    indexes: [
      { fields: ['space_id', 'category'] },
      { fields: ['deleted_at'] },
      { fields: ['created_by', 'client_key'], unique: true },
    ],
  },
);
