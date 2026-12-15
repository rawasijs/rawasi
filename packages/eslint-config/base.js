// Rules every project shares. Each workspace layers its own config on top of one of these presets.
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

/** Apps never import other apps. Pass the project's own app package names to forbid them too. */
export function boundaryRule(appPackages = []) {
  return {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['**/apps/*', '**/apps/*/**'],
            message: 'Apps never import other apps. Move shared code to packages/.',
          },
          ...(appPackages.length > 0
            ? [{ group: appPackages, message: 'Apps are not libraries.' }]
            : []),
        ],
      },
    ],
  };
}

export const ignores = {
  ignores: [
    '**/dist/**',
    '**/build/**',
    '**/.next/**',
    '**/coverage/**',
    '**/node_modules/**',
    '**/*.d.ts',
    '**/openapi.json',
    // Generated code (Prisma clients and the like).
    '**/src/generated/**',
  ],
};

/**
 * @param {string} tsconfigRootDir
 * @param {{ appPackages?: string[] }} [options]
 */
export function base(tsconfigRootDir, options = {}) {
  return tseslint.config(
    ignores,
    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      rules: {
        ...boundaryRule(options.appPackages),
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/no-floating-promises': 'error',
        '@typescript-eslint/consistent-type-imports': [
          'error',
          { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
        ],
        '@typescript-eslint/no-unused-vars': [
          'error',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
        ],
        eqeqeq: ['error', 'always'],
        'no-console': ['error', { allow: ['warn', 'error'] }],
      },
    },
    {
      // Tests assert on mocked methods (`expect(store.save).toHaveBeenCalled()`).
      files: ['**/*.{spec,test,e2e-spec,int-spec}.{ts,tsx}', '**/__tests__/**', '**/test/**'],
      rules: { '@typescript-eslint/unbound-method': 'off' },
    },
    {
      files: ['**/*.{js,mjs,cjs}'],
      ...tseslint.configs.disableTypeChecked,
    },
    prettier,
  );
}

export default base;
