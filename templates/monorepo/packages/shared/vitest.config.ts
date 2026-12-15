import { defineConfig } from 'vitest/config';

// Dates are read in Riyadh whatever the machine's time zone says.
export default defineConfig({ test: { env: { TZ: 'UTC' } } });
