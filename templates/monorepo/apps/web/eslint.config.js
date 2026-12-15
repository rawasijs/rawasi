import { react } from '@rawasi/eslint-config/react';

export default [
  { ignores: ['dist', 'playwright-report', 'test-results'] },
  ...react(import.meta.dirname, { appPackages: ['@starter/api', '@starter/mobile'] }),
];
