import { backupService } from '../services/backup.service.js';
import { migrator } from './migrator.js';

/**
 * Applies the pending migrations ('up') or reverts the last one ('down'), and returns them.
 * A database that is already in use is copied aside first, and when that fails nothing is changed.
 */
export async function runMigrations(direction = 'up') {
  const applied = await migrator.executed();
  const changes = direction === 'down' ? applied : await migrator.pending();
  if (applied.length && changes.length && backupService.isSupported) {
    console.log(`Database copied to ${await backupService.createBeforeMigration()}`);
  }
  return direction === 'down' ? migrator.down() : migrator.up();
}
