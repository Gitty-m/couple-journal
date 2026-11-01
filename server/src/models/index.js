import { sequelize } from '../config/database.js';
import { User } from './User.js';
import { Space } from './Space.js';
import { SpaceMember } from './SpaceMember.js';
import { CoupleInvite } from './CoupleInvite.js';
import { Event } from './Event.js';
import { Memory } from './Memory.js';
import { Idea } from './Idea.js';
import { Photo } from './Photo.js';

// Membership: users ↔ spaces
Space.belongsToMany(User, { through: SpaceMember, foreignKey: 'spaceId', otherKey: 'userId', as: 'members' });
User.belongsToMany(Space, { through: SpaceMember, foreignKey: 'userId', otherKey: 'spaceId', as: 'spaces' });
Space.hasMany(SpaceMember, { foreignKey: 'spaceId', onDelete: 'CASCADE' });
SpaceMember.belongsTo(Space, { foreignKey: 'spaceId' });
SpaceMember.belongsTo(User, { foreignKey: 'userId' });

// Content: belongs to a space, remembers who created it
for (const model of [Event, Memory, Idea]) {
  Space.hasMany(model, { foreignKey: { name: 'spaceId', allowNull: false }, onDelete: 'CASCADE' });
  model.belongsTo(Space, { foreignKey: { name: 'spaceId', allowNull: false } });
  model.belongsTo(User, { foreignKey: 'createdBy', as: 'creator', onDelete: 'SET NULL' });
}

// Photos: belong to a space; attached to a memory once an import is saved
Space.hasMany(Photo, { foreignKey: { name: 'spaceId', allowNull: false }, onDelete: 'CASCADE' });
Photo.belongsTo(Space, { foreignKey: { name: 'spaceId', allowNull: false } });
Photo.belongsTo(User, { foreignKey: 'createdBy', as: 'creator', onDelete: 'SET NULL' });
Memory.hasMany(Photo, { foreignKey: 'memoryId', as: 'photos', onDelete: 'CASCADE' });
Photo.belongsTo(Memory, { foreignKey: 'memoryId' });

CoupleInvite.belongsTo(User, { foreignKey: 'createdBy', as: 'creator', onDelete: 'CASCADE' });

export { sequelize, User, Space, SpaceMember, CoupleInvite, Event, Memory, Idea, Photo };
