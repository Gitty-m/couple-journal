import { sequelize } from '../config/database.js';
import { User } from './User.js';
import { Event } from './Event.js';
import { Memory } from './Memory.js';
import { Idea } from './Idea.js';

const ownedByUser = { foreignKey: { name: 'userId', allowNull: false }, onDelete: 'CASCADE' };

for (const model of [Event, Memory, Idea]) {
  User.hasMany(model, ownedByUser);
  model.belongsTo(User, ownedByUser);
}

export { sequelize, User, Event, Memory, Idea };
