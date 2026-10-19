import fs from 'node:fs';
import path from 'node:path';
import { Sequelize } from 'sequelize';
import { config } from './index.js';

function createSequelize() {
  const options = { logging: false, define: { underscored: true } };

  if (config.db.url) {
    return new Sequelize(config.db.url, options);
  }

  const storage = path.resolve(config.db.sqliteStorage);
  fs.mkdirSync(path.dirname(storage), { recursive: true });
  return new Sequelize({ dialect: 'sqlite', storage, ...options });
}

export const sequelize = createSequelize();
