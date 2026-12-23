import { defineConfig } from 'vitest/config';

// Only this package's tests: the copied starter has its own, run in templates/monorepo. Most of them
// write a whole project, or run a tool on one: on a busy CI runner that can pass Vitest's 5 s default.
export default defineConfig({
  test: { include: ['src/**/*.spec.ts'], testTimeout: 60_000, hookTimeout: 60_000 },
});
