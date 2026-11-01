// CLI: `npm run db:migrate` applies pending migrations, `npm run db:rollback` reverts the last one.
import { sequelize } from '../config/database.js';
import { migrator } from './migrator.js';

const command = process.argv[2] || 'up';

try {
  const applied = command === 'down' ? await migrator.down() : await migrator.up();
  const verb = command === 'down' ? 'Reverted' : 'Applied';
  console.log(applied.length ? `${verb}: ${applied.map((m) => m.name).join(', ')}` : 'Nothing to do');
} finally {
  await sequelize.close();
}
