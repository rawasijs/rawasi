import { defineConfig, devices } from '@playwright/test';

/** The web app (started here) and the API it talks to (started beforehand, on a test database). */
const WEB = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
const port = new URL(WEB).port;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  // One administrator's story, in order, on one signed-in page.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: WEB,
    viewport: { width: 1440, height: 900 },
    locale: 'ar-SA',
    timezoneId: 'Asia/Riyadh',
    // Recorded only when CI retries a failed test, so a red run comes with its trace.
    trace: 'on-first-retry',
  },
  webServer: {
    // CI tests the bundle that ships; locally the dev server is quicker to start.
    command: process.env.CI
      ? `pnpm build && pnpm preview --port ${port} --strictPort`
      : `pnpm dev --port ${port} --strictPort`,
    url: WEB,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
