import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** photo: an uploaded image. text: words on a background. profile: recommending another profile. memory: sharing one of our memories. */
export const STORY_KINDS = Object.freeze(['photo', 'text', 'profile', 'memory']);
/** private: only the space's members. public: followers in their stories bar, and anyone on the profile. */
export const STORY_VISIBILITIES = Object.freeze(['private', 'public']);
/** Gradient presets for text stories; the client maps each key to colors. */
export const STORY_BACKGROUNDS = Object.freeze(['rose', 'sunset', 'ocean', 'night', 'mint', 'gold']);
export const STORY_LIFETIME_MS = 24 * 60 * 60 * 1000;

export class Story extends Model {}

Story.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    profileId: { type: DataTypes.UUID, allowNull: false },
    createdBy: { type: DataTypes.UUID, allowNull: true },
    kind: { type: DataTypes.STRING(10), allowNull: false, validate: { isIn: [STORY_KINDS] } },
    text: { type: DataTypes.STRING(300), allowNull: false, defaultValue: '' },
    background: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'rose',
      validate: { isIn: [STORY_BACKGROUNDS] },
    },
    refProfileId: { type: DataTypes.UUID, allowNull: true },
    refMemoryId: { type: DataTypes.UUID, allowNull: true },
    visibility: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'private',
      validate: { isIn: [STORY_VISIBILITIES] },
    },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    // Hidden after a report, from everyone but its space's members (audience.service.js).
    hiddenAt: { type: DataTypes.DATE, allowNull: true },
  },
  { sequelize, modelName: 'Story', tableName: 'stories', indexes: [{ fields: ['profile_id', 'expires_at'] }] },
);
