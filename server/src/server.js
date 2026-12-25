import { createApp } from './app.js';
import { config } from './config/index.js';
import { prepareDatabase } from './config/database.js';
import { sequelize } from './models/index.js';
import { runMigrations } from './db/runMigrations.js';
import { photoService } from './services/photo.service.js';
import { mediaService } from './services/media.service.js';
import { backupService } from './services/backup.service.js';
import { problemService } from './services/problem.service.js';
import { pushService } from './services/push.service.js';
import { reminderService } from './services/reminder.service.js';
import { reportService } from './services/report.service.js';
import { sessionService } from './services/session.service.js';
import { storyService } from './services/story.service.js';
import { trashService } from './services/trash.service.js';

/**
 * How often whatever is past its time is deleted: stories after 24 hours, the trash after 30 days
 * (both are already hidden from the moment they expire).
 */
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

/** Once a day, a backup of the journal, unless BACKUP_AUTO is off. A failure is told, and tried again next hour. */
async function backUpIfDue() {
  if (!config.backup.auto || !backupService.isSupported) return;
  const dir = await backupService.createIfDue();
  if (dir) console.log(`✓ Daily backup saved in ${dir}`);
}

async function cleanUp() {
  await photoService.removeAbandoned();
  await mediaService.removeAbandoned();
  await storyService.removeExpired();
  await trashService.removeExpired();
  await sessionService.removeExpired();
  await pushService.removeEnded();
  await reminderService.removeOld();
}

async function start() {
  await prepareDatabase();
  await runMigrations();
  await cleanUp();
  const [openReports, problems] = await Promise.all([reportService.countOpen(), problemService.count()]);

  const server = createApp().listen(config.port, config.host, (err) => {
    if (err) {
      const taken = err.code === 'EADDRINUSE';
      console.error(taken ? `Port ${config.port} is already in use. Is the server already running?` : err);
      process.exit(1);
    }
    console.log(`✓ Server running on http://localhost:${config.port} (${config.env})`);
    if (openReports > 0)
      console.log(`  Reports waiting in the community: ${openReports}. Double-click reports.cmd to go over them.`);
    if (problems > 0) console.log(`  Problems people wrote about: ${problems}. Double-click reports.cmd to read them.`);
  });
  const hourly = () => {
    cleanUp().catch((err) => console.error('Cleanup failed:', err));
    backUpIfDue().catch((err) => console.error('Daily backup failed:', err));
    reminderService.sendDue().catch((err) => console.error('Reminders failed:', err));
  };
  // A minute after starting, so the backup doesn't slow the first pages down.
  setTimeout(hourly, 60 * 1000).unref();
  const cleanupTimer = setInterval(hourly, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();

  const shutdown = () => server.close(() => sequelize.close().then(() => process.exit(0)));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
