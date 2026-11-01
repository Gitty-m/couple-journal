import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

/**
 * An uploaded image. The files themselves live on disk (photoStorage.service.js), named by the photo id.
 * Until an import is saved, memoryId is null and the photo is only "staged".
 */
export class Photo extends Model {}

Photo.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    spaceId: { type: DataTypes.UUID, allowNull: false },
    createdBy: { type: DataTypes.UUID, allowNull: true },
    memoryId: { type: DataTypes.UUID, allowNull: true },
    width: { type: DataTypes.INTEGER, allowNull: true },
    height: { type: DataTypes.INTEGER, allowNull: true },
    takenAt: { type: DataTypes.DATE, allowNull: true },
    takenOn: { type: DataTypes.DATEONLY, allowNull: true },
    latitude: { type: DataTypes.DOUBLE, allowNull: true },
    longitude: { type: DataTypes.DOUBLE, allowNull: true },
  },
  {
    sequelize,
    modelName: 'Photo',
    tableName: 'photos',
    indexes: [{ fields: ['space_id'] }, { fields: ['memory_id'] }],
  },
);
