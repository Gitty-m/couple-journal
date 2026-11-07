import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class CommentLike extends Model {}

CommentLike.init(
  {
    profileId: { type: DataTypes.UUID, primaryKey: true },
    commentId: { type: DataTypes.UUID, primaryKey: true },
  },
  { sequelize, modelName: 'CommentLike', tableName: 'comment_likes', updatedAt: false },
);
