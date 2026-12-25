import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class MemoryComment extends Model {}

MemoryComment.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    memoryId: { type: DataTypes.UUID, allowNull: false },
    profileId: { type: DataTypes.UUID, allowNull: false },
    // A reply's top-level comment (replies are one level deep).
    parentId: { type: DataTypes.UUID, allowNull: true },
    text: { type: DataTypes.STRING(500), allowNull: false },
    // Which member of the profile's journal wrote it: shown only to that journal's members (engagement.service.js).
    writtenBy: { type: DataTypes.UUID, allowNull: true },
    // Written by a member while the memory was private: only this journal's members see it, whoever sees the memory now.
    onlySpaceId: { type: DataTypes.UUID, allowNull: true },
    // Hidden after a report, from everyone but its space's members (audience.service.js).
    hiddenAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: 'MemoryComment',
    tableName: 'memory_comments',
    indexes: [{ fields: ['memory_id'] }, { fields: ['parent_id'] }],
  },
);
