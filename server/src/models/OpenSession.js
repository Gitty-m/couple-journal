import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** A device the account is signed in on (sessionService.list). Its id is the session token's jti. */
export class OpenSession extends Model {}

OpenSession.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    device: { type: DataTypes.STRING(80), allowNull: false },
    lastSeenAt: { type: DataTypes.DATE, allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    modelName: 'OpenSession',
    tableName: 'open_sessions',
    updatedAt: false,
    indexes: [{ fields: ['user_id'] }, { fields: ['expires_at'] }],
  },
);
