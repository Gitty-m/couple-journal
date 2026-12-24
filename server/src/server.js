import { createApp } from './app.js';
import { config } from './config/index.js';
import { prepareDatabase } from './config/database.js';
import { sequelize } from './models/index.js';
import { runMigrations } from './db/runMigrations.js';
import { photoService } from './services/photo.service.js';
import { problemService } from './services/problem.service.js';
import { reportService } from './services/report.service.js';
import { sessionService } from './services/session.service.js';
import { storyService } from './services/story.service.js';
import { trashService } from './services/trash.service.js';

/**
 * How often whatever is past its time is deleted: stories after 24 hours, the trash after 30 days
 * (both are already hidden from the moment they expire).
 */
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

async function cleanUp() {
  await photoService.removeAbandoned();
  await storyService.removeExpired();
  await trashService.removeExpired();
  await sessionService.removeExpired();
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
  const cleanupTimer = setInterval(
    () => cleanUp().catch((err) => console.error('Cleanup failed:', err)),
    CLEANUP_INTERVAL_MS,
  );
  cleanupTimer.unref();

  const shutdown = () => server.close(() => sequelize.close().then(() => process.exit(0)));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
