import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export const MEDIA_KINDS = Object.freeze(['audio', 'video']);

/** A memory's voice recording or video (mediaService). The file lives on disk, named by the id. */
export class MemoryMedia extends Model {}

MemoryMedia.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    spaceId: { type: DataTypes.UUID, allowNull: false },
    memoryId: { type: DataTypes.UUID, allowNull: true },
    createdBy: { type: DataTypes.UUID, allowNull: true },
    kind: { type: DataTypes.STRING(8), allowNull: false, validate: { isIn: [MEDIA_KINDS] } },
    mime: { type: DataTypes.STRING(40), allowNull: false },
    bytes: { type: DataTypes.INTEGER, allowNull: false },
    position: { type: DataTypes.INTEGER, allowNull: true },
    // Taken out of a memory: waits in the trash 30 days (mediaService.setForMemory)
    removedFromMemoryId: { type: DataTypes.UUID, allowNull: true },
    removedAt: { type: DataTypes.DATE, allowNull: true },
    removedBy: { type: DataTypes.UUID, allowNull: true },
  },
  {
    sequelize,
    modelName: 'MemoryMedia',
    tableName: 'memory_media',
    indexes: [{ fields: ['space_id'] }, { fields: ['memory_id'] }],
  },
);
