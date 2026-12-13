import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export const REPORT_TARGETS = Object.freeze(['memory', 'comment', 'story', 'profile']);
export const REPORT_REASONS = Object.freeze(['sexual', 'harassment', 'private_info', 'spam', 'other']);
/** open: waiting. hidden / left: what the person who runs the server decided. */
export const REPORT_STATUSES = Object.freeze(['open', 'hidden', 'left']);

/** A profile reporting something it saw in the community. It keeps no copy of it, only what it is and why. */
export class Report extends Model {}

Report.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    reporterProfileId: { type: DataTypes.UUID, allowNull: false },
    targetType: { type: DataTypes.STRING(10), allowNull: false, validate: { isIn: [REPORT_TARGETS] } },
    targetId: { type: DataTypes.UUID, allowNull: false },
    reason: { type: DataTypes.STRING(20), allowNull: false, validate: { isIn: [REPORT_REASONS] } },
    note: { type: DataTypes.STRING(500), allowNull: false, defaultValue: '' },
    status: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'open',
      validate: { isIn: [REPORT_STATUSES] },
    },
    handledAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: 'Report',
    tableName: 'reports',
    updatedAt: false,
    indexes: [{ unique: true, fields: ['reporter_profile_id', 'target_type', 'target_id'] }, { fields: ['status'] }],
  },
);
