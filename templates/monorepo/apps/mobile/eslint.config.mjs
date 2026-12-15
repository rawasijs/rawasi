import { react } from '@rawasi/eslint-config/react';

export default [
  // Tool configs Expo and Jest load with require().
  {
    ignores: [
      'dist',
      '.expo',
      'expo-env.d.ts',
      'babel.config.js',
      'metro.config.js',
      'jest.config.js',
    ],
  },
  ...react(import.meta.dirname, { appPackages: ['@starter/api', '@starter/web'] }),
];
