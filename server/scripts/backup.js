// CLI: `npm run backup -w server` copies the database and the photos to a new folder in BACKUP_DIR.
// Safe while the server is running. Restoring: see "גיבוי ושחזור" in README.md.
import fs from 'node:fs/promises';
import path from 'node:path';
import { backupService, BACKUP_DATABASE, BACKUP_UPLOADS } from '../src/services/backup.service.js';

async function sizeOf(target) {
  const stat = await fs.stat(target).catch(() => null);
  if (!stat?.isDirectory()) return stat?.size ?? 0;
  const sizes = await Promise.all((await fs.readdir(target)).map((name) => sizeOf(path.join(target, name))));
  return sizes.reduce((sum, size) => sum + size, 0);
}

const megabytes = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

if (!backupService.isSupported) {
  console.error(
    'Only SQLite is supported. Back up the database in DATABASE_URL with its own tools, and copy the photos folder.',
  );
  process.exit(1);
}

const startedAt = Date.now();
const dir = await backupService.create();
console.log(`✓ Backup saved in ${dir}`);
console.log(`  Database: ${megabytes(await sizeOf(path.join(dir, BACKUP_DATABASE)))}`);
console.log(`  Photos: ${megabytes(await sizeOf(path.join(dir, BACKUP_UPLOADS)))}`);
console.log(`  Time: ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
