import globals from 'globals';
import tseslint from 'typescript-eslint';
import { base } from './base.js';

/**
 * NestJS preset. `consistent-type-imports` must not turn a class used in a decorated constructor
 * into `import type`, which erases the DI metadata at runtime, so the parser is told decorators
 * emit metadata.
 * @param {string} tsconfigRootDir
 * @param {{ appPackages?: string[] }} [options]
 */
export function nest(tsconfigRootDir, options = {}) {
  return tseslint.config(...base(tsconfigRootDir, options), {
    languageOptions: {
      globals: { ...globals.node, ...globals.jest, ...globals.vitest },
      parserOptions: { emitDecoratorMetadata: true, experimentalDecorators: true },
    },
  });
}

export default nest;
