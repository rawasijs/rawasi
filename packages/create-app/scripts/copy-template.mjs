// Copies templates/monorepo into the package (published with it), leaving out what is built,
// cached or local: the same list createApp leaves out when it copies the starter into a project.
import { cpSync, rmSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const from = join(here, '../../../templates/monorepo');
const to = join(here, '../template');
const SKIP = new Set([
  'node_modules',
  'dist',
  'coverage',
  '.env',
  '.expo',
  'test-results',
  'playwright-report',
]);

rmSync(to, { recursive: true, force: true });
cpSync(from, to, {
  recursive: true,
  filter: (src) =>
    !SKIP.has(basename(src)) &&
    !src.endsWith('.tsbuildinfo') &&
    !src.endsWith(`${sep}src${sep}generated`),
});
