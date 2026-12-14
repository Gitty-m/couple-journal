import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** A problem with the app that someone wrote about. It doesn't say who, and nothing from their journal goes with it. */
export class Problem extends Model {}

Problem.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    text: { type: DataTypes.STRING(1000), allowNull: false },
    // { version, browser, screen, page, error }: each only if it was left in (problem.validator.js)
    details: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '{}',
      get() {
        return JSON.parse(this.getDataValue('details'));
      },
      set(value) {
        this.setDataValue('details', JSON.stringify(value));
      },
    },
  },
  { sequelize, modelName: 'Problem', tableName: 'problems', updatedAt: false },
);
