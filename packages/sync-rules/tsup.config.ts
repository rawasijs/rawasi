import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/cli.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  // The CLI runs as `sync-rules`; the line is harmless in the library entry.
  banner: { js: '#!/usr/bin/env node' },
});
