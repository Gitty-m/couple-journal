import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/**
 * Who sees a memory besides the space's members. private: nobody (the default). link: anyone with its link.
 * public: also listed on the profile and in feeds, while the profile itself is public.
 */
export const MEMORY_VISIBILITIES = Object.freeze(['private', 'link', 'public']);

/** Deleting one moves it to the trash: the row stays, with `deletedAt`, and queries skip it (`paranoid`). */
export class Memory extends Model {}

Memory.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    spaceId: { type: DataTypes.UUID, allowNull: false },
    createdBy: { type: DataTypes.UUID, allowNull: true },
    title: { type: DataTypes.STRING(120), allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    mood: { type: DataTypes.STRING(16), allowNull: false, defaultValue: '❤️' },
    text: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    place: { type: DataTypes.STRING(120), allowNull: true },
    visibility: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'private',
      validate: { isIn: [MEMORY_VISIBILITIES] },
    },
    // When it was first made public: feeds are ordered by this, not by the (often old) memory date.
    publishedAt: { type: DataTypes.DATE, allowNull: true },
    // The event it tells about, when it was written from one ("איך היה?"). For members only, and never a permission.
    eventId: { type: DataTypes.UUID, allowNull: true },
    // The browser's own id for it, so one that is saved twice is there once (memoryService.create).
    clientKey: { type: DataTypes.UUID, allowNull: true },
    // When its writer brought it here from their own journal (crud.move); null: it was written here.
    sharedAt: { type: DataTypes.DATE, allowNull: true },
    // Raised by every edit. An edit says which one it was written over (spaceScopedCrud.service.js, findToEdit).
    revision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    deletedBy: { type: DataTypes.UUID, allowNull: true },
    // Hidden after a report, from everyone but its space's members (audience.service.js).
    hiddenAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: 'Memory',
    tableName: 'memories',
    paranoid: true,
    indexes: [
      { fields: ['space_id'] },
      { fields: ['deleted_at'] },
      { fields: ['event_id'] },
      { fields: ['created_by', 'client_key'], unique: true },
    ],
  },
);
