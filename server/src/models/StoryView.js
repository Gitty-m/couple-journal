import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** A profile saw a story: drives the "seen" ring, and the view count the owners see. */
export class StoryView extends Model {}

StoryView.init(
  {
    storyId: { type: DataTypes.UUID, primaryKey: true },
    profileId: { type: DataTypes.UUID, primaryKey: true },
  },
  { sequelize, modelName: 'StoryView', tableName: 'story_views', updatedAt: false },
);
