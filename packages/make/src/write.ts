import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type * as Prettier from 'prettier';

export class MakeError extends Error {}

/**
 * A project made with its structure only has no accounts, so no permissions: what a generated
 * module's routes and screens are opened by.
 */
export const NO_ACCOUNTS =
  'this project has no accounts, and a module’s routes and screens each name a permission: add accounts first (pnpm rawasi add accounts)';

/** Refuses a project made without accounts (an API with no `src/common/permissions.ts`). */
export function requireAccounts(api: string): void {
  if (
    existsSync(join(api, 'src/app.module.ts')) &&
    !existsSync(join(api, 'src/common/permissions.ts'))
  )
    throw new MakeError(NO_ACCOUNTS);
}

/** Inserts `text` on the lines before the line holding `marker`. */
export function insertBefore(content: string, marker: string, text: string, file: string): string {
  const at = content.indexOf(marker);
  if (at < 0)
    throw new MakeError(
      `${file}: the "${marker}" comment is missing (put it back where generated code goes)`,
    );
  const lineStart = content.lastIndexOf('\n', at) + 1;
  return content.slice(0, lineStart) + text + content.slice(lineStart);
}

type Format = (code: string, file: string) => Promise<string>;

/** The project's own Prettier, when it has one; otherwise files are written as generated. */
async function formatter(root: string): Promise<Format> {
  let prettier: typeof Prettier;
  try {
    const entry = createRequire(join(root, 'package.json')).resolve('prettier');
    const mod = (await import(pathToFileURL(entry).href)) as typeof Prettier & {
      default?: typeof Prettier;
    };
    // Its CommonJS entry arrives as `default` when this file runs as CommonJS.
    prettier = mod.default ?? mod;
  } catch {
    return (code) => Promise.resolve(code);
  }
  return async (code, file) => {
    const config = (await prettier.resolveConfig(file)) ?? {};
    return prettier.format(code, { ...config, filepath: file });
  };
}

/**
 * Formats every file first and writes them after: a failure anywhere (a formatter error, a bad
 * template) leaves the project exactly as it was.
 */
export async function writeAll(root: string, files: Record<string, string>): Promise<void> {
  const format = await formatter(root);
  const ready: [string, string][] = [];
  for (const [file, content] of Object.entries(files)) {
    const path = join(root, file);
    ready.push([path, /\.tsx?$/.test(file) ? await format(content, path) : content]);
  }
  for (const [path, content] of ready) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
}
