import { defineConfig, devices } from '@playwright/test';

const PORT = 4599;
const fakeMic = {
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['microphone'],
};
const baseURL = `http://127.0.0.1:${PORT}`;

/** Browser tests of the built app (e2e/), in the engines of Chrome, Safari and Firefox. See "Tests" in CLAUDE.md. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'he-IL',
    timezoneId: 'Asia/Jerusalem',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // The offline worker (client/public/sw.js) stays out of the way of the tests that route requests; offline.spec.js
    // allows it.
    serviceWorkers: 'block',
    // The app's motion (styles/motion.css, features/motion/) stays still in the tests; e2e/motion.spec.js turns it on.
    reducedMotion: 'reduce',
  },
  projects: [
    // A pretend microphone in Chromium, for the voice note (memories.spec.js)
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, ...fakeMic },
    },
    { name: 'chromium-phone', use: { ...devices['Pixel 7'], ...fakeMic } },
    { name: 'webkit-phone', use: { ...devices['iPhone 14'] } },
    { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'npm run build && node e2e/server.js',
    url: `${baseURL}/api/health`,
    env: { E2E_PORT: String(PORT) },
    timeout: 120_000,
    // Always a fresh server and database, never one that happens to be running.
    reuseExistingServer: false,
  },
});
