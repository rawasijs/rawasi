import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: { setupFiles: ['reflect-metadata', './src/__tests__/setup.ts'], testTimeout: 30_000 },
});
