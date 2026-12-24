import { react } from '@rawasi/eslint-config/react';

export default [
  { ignores: ['build', '.react-router'] },
  ...react(import.meta.dirname, {
    appPackages: ['@starter/api', '@starter/web', '@starter/mobile'],
  }),
  {
    // Loaders throw responses (a redirect, a 404) for React Router to answer with.
    files: ['app/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/only-throw-error': [
        'error',
        { allow: [{ from: 'lib', name: 'Response' }] },
      ],
    },
  },
  {
    // Route modules export what React Router reads beside the component.
    files: ['app/root.tsx', 'app/routes/**/*.tsx'],
    rules: {
      'react-refresh/only-export-components': [
        'warn',
        {
          allowConstantExport: true,
          allowExportNames: [
            'action',
            'ErrorBoundary',
            'handle',
            'headers',
            'Layout',
            'links',
            'loader',
            'meta',
            'middleware',
            'shouldRevalidate',
          ],
        },
      ],
    },
  },
];
