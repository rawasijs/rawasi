import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['src/test/setup.ts'],
      // Dates are read in Riyadh whatever the machine says.
      env: { TZ: 'UTC' },
      // A screen filled in as a person does it takes a second or two on a laptop: on a busy CI runner
      // that can pass Vitest's 5 s default.
      testTimeout: 20_000,
    },
  }),
);
