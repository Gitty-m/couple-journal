import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** private: only the space's members see the profile. public: anyone can find it, follow it and see its public items. */
export const PROFILE_VISIBILITIES = Object.freeze(['private', 'public']);

/**
 * The social face of a space: a personal profile ("שלי") or a couple profile ("שלנו").
 * Created on first use with a generated handle; private until the owners make it public.
 */
export class Profile extends Model {}

Profile.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    spaceId: { type: DataTypes.UUID, allowNull: false, unique: true },
    // Lowercase latin letters, digits, dots and underscores (validators/profile.validator.js).
    handle: { type: DataTypes.STRING(30), allowNull: false, unique: true },
    displayName: { type: DataTypes.STRING(60), allowNull: false },
    bio: { type: DataTypes.STRING(160), allowNull: false, defaultValue: '' },
    avatarPhotoId: { type: DataTypes.UUID, allowNull: true },
    visibility: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'private',
      validate: { isIn: [PROFILE_VISIBILITIES] },
    },
    // Hidden after a report, from everyone but its space's members (audience.service.js).
    hiddenAt: { type: DataTypes.DATE, allowNull: true },
  },
  { sequelize, modelName: 'Profile', tableName: 'profiles' },
);
