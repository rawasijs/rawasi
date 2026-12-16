import { defineConfig } from 'vitest/config';

// Not vite.config.ts: React Router's plugin builds the whole app; tests import modules directly.
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['app/**/*.test.{ts,tsx}'],
    setupFiles: ['app/test/setup.ts'],
    // Dates are read in Riyadh whatever the machine says.
    env: { TZ: 'UTC' },
  },
});
