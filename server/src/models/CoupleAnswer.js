import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** One member's answer to the question of the day in a couple journal (questionService). */
export class CoupleAnswer extends Model {}

CoupleAnswer.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    spaceId: { type: DataTypes.UUID, allowNull: false },
    userId: { type: DataTypes.UUID, allowNull: false },
    day: { type: DataTypes.DATEONLY, allowNull: false },
    question: { type: DataTypes.INTEGER, allowNull: false },
    text: { type: DataTypes.TEXT, allowNull: false },
  },
  {
    sequelize,
    modelName: 'CoupleAnswer',
    tableName: 'couple_answers',
    indexes: [{ fields: ['space_id', 'day', 'user_id'], unique: true }, { fields: ['user_id'] }],
  },
);
