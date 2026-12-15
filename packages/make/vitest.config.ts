import { defineConfig } from 'vitest/config';

// The generated-project test installs nothing but compiles and runs a whole module: give it time.
export default defineConfig({
  test: { include: ['src/**/*.spec.ts'], testTimeout: 240_000, hookTimeout: 240_000 },
});
