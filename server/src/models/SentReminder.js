import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** A reminder that already went: who, which event, which day, how long before. Kept for a month. */
export class SentReminder extends Model {}

SentReminder.init(
  {
    key: { type: DataTypes.STRING(200), primaryKey: true },
    sentAt: { type: DataTypes.DATE, allowNull: false },
  },
  { sequelize, modelName: 'SentReminder', tableName: 'sent_reminders', timestamps: false },
);
