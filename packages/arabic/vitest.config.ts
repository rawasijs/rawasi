import { defineConfig } from 'vitest/config';

// Some tests look up tens of thousands of words, every one from every other: half a second on a laptop,
// and on a busy CI runner near Vitest's 5 s default.
export default defineConfig({ test: { testTimeout: 30_000 } });
