import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/**
 * memory: part of a memory (or "staged" in an unfinished import while memoryId is null).
 * story: the image of a story (storyId). avatar: a profile picture (profiles.avatar_photo_id).
 */
export const PHOTO_PURPOSES = Object.freeze(['memory', 'story', 'avatar']);

/** A memory's photos as the user ordered them; the first is its cover. */
export const PHOTO_ORDER = Object.freeze([
  ['position', 'ASC'],
  ['takenAt', 'ASC'],
  ['createdAt', 'ASC'],
]);

/** An uploaded image. The files themselves live on disk (photoStorage.service.js), named by the photo id. */
export class Photo extends Model {}

Photo.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    spaceId: { type: DataTypes.UUID, allowNull: false },
    createdBy: { type: DataTypes.UUID, allowNull: true },
    purpose: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'memory',
      validate: { isIn: [PHOTO_PURPOSES] },
    },
    memoryId: { type: DataTypes.UUID, allowNull: true },
    storyId: { type: DataTypes.UUID, allowNull: true },
    // The browser's own id for it, so one that is sent twice is stored once (photoService.create).
    uploadKey: { type: DataTypes.UUID, allowNull: true },
    position: { type: DataTypes.INTEGER, allowNull: true }, // in its memory
    width: { type: DataTypes.INTEGER, allowNull: true },
    height: { type: DataTypes.INTEGER, allowNull: true },
    bytes: { type: DataTypes.INTEGER, allowNull: true }, // of both files; null: stored before this was kept
    takenAt: { type: DataTypes.DATE, allowNull: true },
    takenOn: { type: DataTypes.DATEONLY, allowNull: true },
    latitude: { type: DataTypes.DOUBLE, allowNull: true },
    longitude: { type: DataTypes.DOUBLE, allowNull: true },
    // Taken out of a memory and waiting in the trash (photoService.setForMemory): memoryId is null meanwhile.
    removedFromMemoryId: { type: DataTypes.UUID, allowNull: true },
    removedAt: { type: DataTypes.DATE, allowNull: true },
    removedBy: { type: DataTypes.UUID, allowNull: true },
  },
  {
    sequelize,
    modelName: 'Photo',
    tableName: 'photos',
    indexes: [
      { fields: ['space_id'] },
      { fields: ['memory_id'] },
      { fields: ['removed_at'] },
      { fields: ['space_id', 'created_by', 'upload_key'], unique: true },
    ],
  },
);
