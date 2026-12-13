// CLI: `npm run db:migrate` applies pending migrations, `npm run db:rollback` reverts the last one.
import { prepareDatabase, sequelize } from '../config/database.js';
import { runMigrations } from './runMigrations.js';

const command = process.argv[2] || 'up';

try {
  await prepareDatabase();
  const applied = await runMigrations(command);
  const verb = command === 'down' ? 'Reverted' : 'Applied';
  console.log(applied.length ? `${verb}: ${applied.map((m) => m.name).join(', ')}` : 'Nothing to do');
} finally {
  await sequelize.close();
}
