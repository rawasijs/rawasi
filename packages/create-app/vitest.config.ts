import { defineConfig } from 'vitest/config';

// Only this package's tests: the copied starter has its own, run in templates/monorepo.
export default defineConfig({ test: { include: ['src/**/*.spec.ts'] } });
