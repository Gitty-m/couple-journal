import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class User extends Model {
  /** Never expose credentials to clients. */
  toJSON() {
    const { passwordHash, googleId, tokenVersion, ...safe } = this.get();
    return { ...safe, hasPassword: Boolean(passwordHash), hasGoogle: Boolean(googleId) };
  }
}

User.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    email: {
      type: DataTypes.STRING(254),
      allowNull: false,
      unique: true,
      validate: { isEmail: true },
      set(value) {
        this.setDataValue('email', String(value).trim().toLowerCase());
      },
    },
    passwordHash: { type: DataTypes.STRING, allowNull: true },
    googleId: { type: DataTypes.STRING, allowNull: true, unique: true },
    // Raising it ends every open session
    tokenVersion: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },

    // Profile — filled in after signup, all optional
    name: { type: DataTypes.STRING(50), allowNull: true },
    partnerName: { type: DataTypes.STRING(50), allowNull: true },
    relationshipStart: { type: DataTypes.DATEONLY, allowNull: true },
    avatarUrl: { type: DataTypes.STRING(500), allowNull: true },

    // Whether the memories they open are listed for them (activity.service.js)
    keepViews: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },

    profileComplete: {
      type: DataTypes.VIRTUAL,
      get() {
        return Boolean(this.name && this.partnerName && this.relationshipStart);
      },
    },
  },
  { sequelize, modelName: 'User', tableName: 'users' },
);
