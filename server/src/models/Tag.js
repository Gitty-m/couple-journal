import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export const TAG_SUBJECTS = Object.freeze(['memory', 'story']);
/** A tag shows on the post and on the tagged profile only once the tagged profile approves it. */
export const TAG_STATUSES = Object.freeze(['pending', 'approved', 'declined']);

/** A profile tagged in a memory or a story. subjectId points at the memory or story (by subjectType). */
export class Tag extends Model {}

Tag.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    subjectType: { type: DataTypes.STRING(10), allowNull: false, validate: { isIn: [TAG_SUBJECTS] } },
    subjectId: { type: DataTypes.UUID, allowNull: false },
    profileId: { type: DataTypes.UUID, allowNull: false },
    taggedByProfileId: { type: DataTypes.UUID, allowNull: false },
    status: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'pending',
      validate: { isIn: [TAG_STATUSES] },
    },
  },
  { sequelize, modelName: 'Tag', tableName: 'tags' },
);
