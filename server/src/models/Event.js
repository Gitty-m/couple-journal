import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export const EVENT_TYPES = Object.freeze(['anniversary', 'birthday', 'met', 'date', 'trip', 'other']);

/** Which calendar a yearly event returns by. */
export const EVENT_CALENDARS = Object.freeze(['gregorian', 'hebrew']);

/** How a not-yearly event may return, from its date on (until `repeatUntil`, when there is one). */
export const EVENT_REPEATS = Object.freeze(['weekly', 'monthly']);

/** Deleting one moves it to the trash: the row stays, with `deletedAt`, and queries skip it (`paranoid`). */
export class Event extends Model {}

Event.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    spaceId: { type: DataTypes.UUID, allowNull: false },
    createdBy: { type: DataTypes.UUID, allowNull: true },
    type: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'other',
      validate: { isIn: [EVENT_TYPES] },
    },
    title: { type: DataTypes.STRING(100), allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    // The hour it's at, in Israel ("18:30"); null: the whole day.
    time: { type: DataTypes.STRING(5), allowNull: true },
    // The last day of one that goes on for days. Null: it's only on its date.
    endDate: { type: DataTypes.DATEONLY, allowNull: true },
    yearly: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    repeat: { type: DataTypes.STRING(10), allowNull: true, validate: { isIn: [EVENT_REPEATS] } },
    repeatUntil: { type: DataTypes.DATEONLY, allowNull: true },
    calendar: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'gregorian',
      validate: { isIn: [EVENT_CALENDARS] },
    },
    // It happened in the evening, so its Hebrew date is the next day's. `date` stays the Gregorian one.
    afterSunset: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    // When a partner answered "לא הפעם" to "איך היה?": neither is asked about it again.
    recapDismissedAt: { type: DataTypes.DATE, allowNull: true },
    // Raised by every edit. An edit says which one it was written over (spaceScopedCrud.service.js, findToEdit).
    revision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    deletedBy: { type: DataTypes.UUID, allowNull: true },
    // The browser's own id for it: sent again because the answer was lost, it is the same one.
    clientKey: { type: DataTypes.UUID, allowNull: true },
    // When its writer brought it here from their own journal (crud.move); null: it was written here.
    sharedAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: 'Event',
    tableName: 'events',
    paranoid: true,
    indexes: [
      { fields: ['space_id'] },
      { fields: ['deleted_at'] },
      { fields: ['created_by', 'client_key'], unique: true },
    ],
  },
);
