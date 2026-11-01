import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class Memory extends Model {}

Memory.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    spaceId: { type: DataTypes.UUID, allowNull: false },
    createdBy: { type: DataTypes.UUID, allowNull: true },
    title: { type: DataTypes.STRING(120), allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    mood: { type: DataTypes.STRING(16), allowNull: false, defaultValue: '❤️' },
    text: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    place: { type: DataTypes.STRING(120), allowNull: true },
  },
  { sequelize, modelName: 'Memory', tableName: 'memories', indexes: [{ fields: ['space_id'] }] },
);
