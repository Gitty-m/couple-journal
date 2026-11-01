import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** A short-lived code one partner shares so the other can join their couple space. */
export class CoupleInvite extends Model {}

CoupleInvite.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    code: { type: DataTypes.STRING(16), allowNull: false, unique: true },
    createdBy: { type: DataTypes.UUID, allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
  },
  { sequelize, modelName: 'CoupleInvite', tableName: 'couple_invites', indexes: [{ fields: ['created_by'] }] },
);
