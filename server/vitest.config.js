import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Never let Vite look at server/.env: tests set their own environment (test/helpers/app.js).
  envDir: false,
  // Vite warns about the file:// import in db/migrator.js, which works.
  logLevel: 'error',
  test: {
    include: ['test/**/*.test.js'],
    // One process per file: each boots its own app and database, and sqlite3 is a native module.
    pool: 'forks',
    testTimeout: 15_000,
    hookTimeout: 30_000,
    setupFiles: ['test/setup.js'],
  },
});
