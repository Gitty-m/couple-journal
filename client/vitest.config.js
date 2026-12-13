import { defineConfig } from 'vitest/config';

// Dates are local in the app, so tests run in Israel's time zone, daylight saving time included.
process.env.TZ = 'Asia/Jerusalem';

export default defineConfig({
  test: {
    include: ['src/**/*.test.js'],
    environment: 'node',
  },
});
