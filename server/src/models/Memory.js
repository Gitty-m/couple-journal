import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class Memory extends Model {}

Memory.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    title: { type: DataTypes.STRING(120), allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    mood: { type: DataTypes.STRING(16), allowNull: false, defaultValue: '❤️' },
    text: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  },
  { sequelize, modelName: 'Memory', tableName: 'memories', indexes: [{ fields: ['user_id'] }] },
);
