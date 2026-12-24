import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** A value the server keeps for itself, by name (the key reminders are signed with). */
export class AppSetting extends Model {}

AppSetting.init(
  {
    name: { type: DataTypes.STRING(40), primaryKey: true },
    value: { type: DataTypes.TEXT, allowNull: false },
  },
  { sequelize, modelName: 'AppSetting', tableName: 'app_settings', timestamps: false },
);
