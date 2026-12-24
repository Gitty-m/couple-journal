import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/** personal: one member, private to them. couple: both partners, shared. */
export const SPACE_TYPES = Object.freeze(['personal', 'couple']);

export class Space extends Model {}

Space.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    type: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: { isIn: [SPACE_TYPES] },
    },
    // Set when a couple disconnects. The space and its content are kept, but hidden until they reconnect.
    endedAt: { type: DataTypes.DATE, allowNull: true },
    // Who disconnected it. Not tied to the user's row: an account deleted later leaves the id, which names no one.
    endedBy: { type: DataTypes.UUID, allowNull: true },
    // When a partner deleted their account. The space stays with the other partner.
    memberLeftAt: { type: DataTypes.DATE, allowNull: true },
    // Couple spaces only: when the couple got together. Shared by both partners.
    relationshipStart: { type: DataTypes.DATEONLY, allowNull: true },
  },
  { sequelize, modelName: 'Space', tableName: 'spaces' },
);
