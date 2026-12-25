import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** The fields that an edit can take back: what the memory says, not who sees it or its photos. */
export const VERSIONED_FIELDS = Object.freeze(['title', 'date', 'mood', 'text', 'place']);

/** What a memory said before an edit changed it (memoryService.update), kept for 30 days. */
export class MemoryVersion extends Model {}

MemoryVersion.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    memoryId: { type: DataTypes.UUID, allowNull: false },
    // The journal it was in then: only its members are shown this version (memoryService.versions).
    spaceId: { type: DataTypes.UUID, allowNull: true },
    title: { type: DataTypes.STRING(120), allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    mood: { type: DataTypes.STRING(16), allowNull: false },
    text: { type: DataTypes.TEXT, allowNull: false },
    place: { type: DataTypes.STRING(120), allowNull: true },
    replacedBy: { type: DataTypes.UUID, allowNull: true },
    replacedAt: { type: DataTypes.DATE, allowNull: false },
  },
  { sequelize, modelName: 'MemoryVersion', tableName: 'memory_versions', timestamps: false },
);
