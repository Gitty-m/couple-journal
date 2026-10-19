import { createApp } from './app.js';
import { config } from './config/index.js';
import { sequelize } from './models/index.js';

async function start() {
  await sequelize.authenticate();
  // TODO: replace sync() with versioned migrations before the first real deployment.
  await sequelize.sync();

  const server = createApp().listen(config.port, () => {
    console.log(`✓ Server running on http://localhost:${config.port} (${config.env})`);
  });

  const shutdown = () => server.close(() => sequelize.close().then(() => process.exit(0)));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
