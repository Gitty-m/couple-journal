import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/**
 * follow · like (memoryId) · comment (memoryId, commentId, text) · reply (to the recipient's comment: memoryId,
 * commentId of the reply, text) · comment_like (memoryId, commentId, text of the liked comment)
 * · tag (tagId, and memoryId or storyId) · recommend (storyId: a story recommending the recipient's profile).
 */
export const NOTIFICATION_TYPES = Object.freeze([
  'follow',
  'like',
  'comment',
  'reply',
  'comment_like',
  'tag',
  'recommend',
]);

export class Notification extends Model {}

Notification.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    recipientProfileId: { type: DataTypes.UUID, allowNull: false },
    actorProfileId: { type: DataTypes.UUID, allowNull: false },
    type: { type: DataTypes.STRING(20), allowNull: false, validate: { isIn: [NOTIFICATION_TYPES] } },
    memoryId: { type: DataTypes.UUID, allowNull: true },
    storyId: { type: DataTypes.UUID, allowNull: true },
    tagId: { type: DataTypes.UUID, allowNull: true },
    commentId: { type: DataTypes.UUID, allowNull: true },
    // A short excerpt, e.g. the start of a comment.
    text: { type: DataTypes.STRING(140), allowNull: true },
    readAt: { type: DataTypes.DATE, allowNull: true },
  },
  { sequelize, modelName: 'Notification', tableName: 'notifications', updatedAt: false },
);
