import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/**
 * One browser that agreed to get reminders: where its push service takes them, and the keys they're encrypted for.
 * It stays only while the session that made it is open (push.service.js checks before each send).
 */
export class PushSubscription extends Model {}

PushSubscription.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    endpoint: { type: DataTypes.STRING(1000), allowNull: false, unique: true },
    p256dh: { type: DataTypes.STRING(100), allowNull: false },
    auth: { type: DataTypes.STRING(40), allowNull: false },
    sessionId: { type: DataTypes.UUID, allowNull: true },
    sessionExpiresAt: { type: DataTypes.DATE, allowNull: true },
    tokenVersion: { type: DataTypes.INTEGER, allowNull: false },
    // A notice here when the partner adds a memory or an event (newsService.tell), besides the reminders
    partnerNews: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { sequelize, modelName: 'PushSubscription', tableName: 'push_subscriptions', indexes: [{ fields: ['user_id'] }] },
);
