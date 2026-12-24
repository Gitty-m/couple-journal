import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** A session that was signed out of: its token (by its id) opens nothing until it would have expired anyway. */
export class EndedSession extends Model {}

EndedSession.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true }, // the token's jti
    expiresAt: { type: DataTypes.DATE, allowNull: false },
  },
  { sequelize, modelName: 'EndedSession', tableName: 'ended_sessions', timestamps: false },
);
