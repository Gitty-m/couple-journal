import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export const EVENT_TYPES = Object.freeze(['anniversary', 'birthday', 'met', 'date', 'trip', 'other']);

export class Event extends Model {}

Event.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    spaceId: { type: DataTypes.UUID, allowNull: false },
    createdBy: { type: DataTypes.UUID, allowNull: true },
    type: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'other',
      validate: { isIn: [EVENT_TYPES] },
    },
    title: { type: DataTypes.STRING(100), allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    yearly: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  },
  { sequelize, modelName: 'Event', tableName: 'events', indexes: [{ fields: ['space_id'] }] },
);
