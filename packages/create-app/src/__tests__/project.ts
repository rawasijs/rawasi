import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { createApp, type CreateAppOptions } from '../index';

export const STARTER = resolve(__dirname, '../../../../templates/monorepo');
const PLATFORM = resolve(STARTER, '../..');
/** A project's apps and packages besides the API, whose modules link to its own folders. */
export const MEMBERS = [
  'packages/api-types',
  'packages/api-client',
  'packages/shared',
  'packages/strings',
  'packages/tokens',
  'apps/web',
  'apps/mobile',
  'apps/site',
];
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

export interface TestProject {
  dir: string;
  /** A tool from a member's node_modules/.bin, in that member's folder: its output. */
  run: (
    member: string,
    tool: string,
    args: string[],
    o?: { env?: Record<string, string>; input?: string },
  ) => string;
  remove: () => void;
}

/**
 * A project made from the starter as the CLI leaves it (laid out by its Prettier, its Prisma client
 * generated), in a folder of its own. Its packages are the starter's installed ones: the scope
 * stays `@starter`, so the project's own resolve to its folders.
 */
export function testProject(
  o: Pick<CreateAppOptions, 'apps' | 'features' | 'engine'>,
): TestProject {
  const root = mkdtempSync(join(tmpdir(), 'create-project-'));
  const dir = createApp({
    targetDir: join(root, 'app'),
    name: '@starter/app',
    templateDir: STARTER,
    version: '0.0.0',
    ...o,
  });

  /** A member's node_modules: the starter's packages, the project's own linked to its folders. */
  const linkModules = (member: string) => {
    const from = join(STARTER, member, 'node_modules');
    const to = join(dir, member, 'node_modules');
    mkdirSync(to);
    const link = (src: string, dest: string) => {
      const real = realpathSync(src);
      const own = relative(STARTER, real);
      const mine = !own.startsWith('..') && !own.split(sep).includes('node_modules');
      symlinkSync(mine ? join(dir, own) : real, dest);
    };
    for (const entry of readdirSync(from)) {
      if (entry.startsWith('.') && entry !== '.bin') continue;
      if (!entry.startsWith('@')) {
        link(join(from, entry), join(to, entry));
        continue;
      }
      mkdirSync(join(to, entry));
      for (const pkg of readdirSync(join(from, entry)))
        link(join(from, entry, pkg), join(to, entry, pkg));
    }
  };

  const run: TestProject['run'] = (member, tool, args, { env = {}, input } = {}) => {
    const cwd = join(dir, member);
    try {
      return execFileSync(join(cwd, 'node_modules/.bin', tool), args, {
        cwd,
        env: { ...process.env, CI: '1', NO_COLOR: '1', FORCE_COLOR: '0', ...env },
        encoding: 'utf8',
        stdio: 'pipe',
        input,
      }).replace(ANSI, '');
    } catch (e) {
      const { stdout, stderr } = e as { stdout?: string; stderr?: string };
      throw new Error(
        `${member}: ${tool} ${args.join(' ')} failed\n${stdout ?? ''}${stderr ?? ''}`,
        { cause: e },
      );
    }
  };

  symlinkSync(join(STARTER, 'apps/api/node_modules'), join(dir, 'apps/api/node_modules'));
  symlinkSync(join(PLATFORM, 'node_modules'), join(dir, 'node_modules'));
  for (const m of MEMBERS) if (existsSync(join(dir, m))) linkModules(m);
  // An address of the right kind: nothing is connected to.
  const none = `${o.engine && o.engine !== 'postgresql' ? 'mysql' : 'postgresql'}://x@127.0.0.1:1/x`;
  run('apps/api', 'prisma', ['generate'], { env: { DATABASE_URL: none } });
  // What the CLI does once the packages are installed.
  run('.', 'prettier', ['--write', '.', '--log-level', 'warn']);
  return { dir, run, remove: () => rmSync(root, { recursive: true, force: true }) };
}
