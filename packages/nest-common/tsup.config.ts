import { defineConfig } from 'tsup';

// @swc/core is installed, so tsup emits decorator metadata (needed for Nest DI and swagger types).
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  target: 'es2023',
});
