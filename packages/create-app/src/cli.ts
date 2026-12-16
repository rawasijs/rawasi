import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import * as p from '@clack/prompts';
import { vendor } from '@rawasi/make';
import { banner, colorWanted } from './brand';
import {
  APP_NAMES,
  type AppName,
  createApp,
  CreateAppError,
  type Database,
  defaultDatabaseUrl,
  isDatabaseUrl,
  nextSteps,
  parseApps,
  prepareEnv,
  scopeOf,
} from './index';

const HELP = `create-rawasi [folder] [options]

Starts a new project from the Rawasi starter, a pnpm monorepo: the API (NestJS + Prisma), the
web app (React, Vite), the phone app (Expo) and the public site (React Router, the CMS's pages and
posts), with sign-in, people, roles and permissions, the packages they share, tests and CI. Run it
with no options in a terminal and it asks.

  --apps       the apps to keep: all (default), or some of api,web,mobile,site (the API comes
               with any choice)
  --name       the root package's name (default: the folder's); its scope names the project's own
               packages: acme → @acme/api, @acme/web, @acme/mobile, @acme/shared…
  --title      the name the apps show (default: «التطبيق»)
  --db         where PostgreSQL runs: docker (default: PostgreSQL and Mailpit in containers) or
               local (yours, at --database-url)
  --database-url  the local PostgreSQL's address (default: postgresql://postgres:postgres@
               localhost:5432/<name>); implies --db local
  --env        write apps/api/.env with fresh secrets and the first administrator's password
               (on unless --no-env)
  --install    run pnpm install
  --setup      then pnpm db:setup: the database started (Docker), its tables, the first
               administrator
  --git        start a git repository with a first commit
  -y, --yes    ask nothing: the folder must be given; --install, --setup and --git are on unless
               turned off (--no-install, --no-setup, --no-git)
  --vendor     pack the @rawasi packages from a built checkout of rawasijs/rawasi into the
               project's vendor/: install and CI then need no registry token`;

const PRESETS: { value: AppName[]; label: string; hint: string }[] = [
  {
    value: ['api', 'web', 'mobile', 'site'],
    label: 'API + web + phone + site',
    hint: 'all four, recommended',
  },
  { value: ['api', 'web', 'mobile'], label: 'API + web + phone', hint: 'no public site' },
  { value: ['api', 'web', 'site'], label: 'API + web + site', hint: 'a website and its admin' },
  { value: ['api', 'web'], label: 'API + web', hint: 'NestJS and React' },
  { value: ['api', 'mobile'], label: 'API + phone', hint: 'NestJS and Expo' },
  { value: ['api'], label: 'API only', hint: 'NestJS, Prisma, OpenAPI' },
];

const DOCS = 'https://rawasijs.github.io/rawasi/';

function ownVersion(): string | undefined {
  try {
    const here =
      typeof __dirname === 'string' ? __dirname : dirname(fileURLToPath(import.meta.url));
    return (JSON.parse(readFileSync(join(here, '../package.json'), 'utf8')) as { version: string })
      .version;
  } catch {
    return undefined;
  }
}

function has(cmd: string): boolean {
  const r = spawnSync(cmd, ['--version'], {
    stdio: 'ignore',
    shell: process.platform === 'win32',
  });
  return r.status === 0;
}

/** Runs a command in `cwd`, its output kept: shown only if it fails. */
function run(cmd: string, args: string[], cwd: string): Promise<{ ok: boolean; output: string }> {
  return new Promise((done) => {
    const child = spawn(cmd, args, { cwd, shell: process.platform === 'win32' });
    let output = '';
    child.stdout.on('data', (d: Buffer) => (output += d.toString()));
    child.stderr.on('data', (d: Buffer) => (output += d.toString()));
    child.on('error', (e) => done({ ok: false, output: e.message }));
    child.on('close', (code) => done({ ok: code === 0, output }));
  });
}

const tail = (text: string, lines = 15) => text.trimEnd().split('\n').slice(-lines).join('\n');

function emptyOrMissing(dir: string): boolean {
  const path = resolve(dir);
  return !existsSync(path) || readdirSync(path).length === 0;
}

/** The answer, or the end on Ctrl+C. */
function answer<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) {
    p.cancel('Nothing was created.');
    process.exit(0);
  }
  return value as Exclude<T, symbol>;
}

interface Answers {
  dir: string;
  title?: string;
  apps: AppName[];
  database: Database;
  databaseUrl?: string;
  install: boolean;
  setup: boolean;
  git: boolean;
}

/** Whether Docker answers (installed is not enough: Docker Desktop may be closed). */
const dockerRunning = () =>
  spawnSync('docker', ['info'], { stdio: 'ignore', shell: process.platform === 'win32' }).status ===
  0;

async function ask(given: {
  dir?: string;
  name?: string;
  title?: string;
  apps?: AppName[];
  database?: Database;
  databaseUrl?: string;
  install?: boolean;
  setup?: boolean;
  git?: boolean;
  pnpm: boolean;
  gitFound: boolean;
  dockerFound: boolean;
}): Promise<Answers> {
  let dir = given.dir;
  if (!dir) {
    const v = answer(
      await p.text({
        message: 'Where should the project go?',
        placeholder: 'acme',
        defaultValue: 'acme',
        validate: (value) => {
          const d = value?.trim() || 'acme';
          if (!/^[a-z0-9][a-z0-9._-]*$/.test(basename(resolve(d))))
            return 'Lowercase letters, digits, dots, dashes: it names the packages (@acme/api)';
          if (!emptyOrMissing(d)) return `${d} is not empty`;
          return undefined;
        },
      }),
    );
    dir = v.trim() || 'acme';
  }

  let title = given.title;
  if (title === undefined) {
    const v = answer(
      await p.text({
        message: 'The name people see in the apps',
        placeholder: 'التطبيق',
      }),
    );
    title = v.trim() || undefined;
  }

  let apps = given.apps;
  if (!apps) {
    const v = answer(
      await p.select({
        message: 'Which apps?',
        options: PRESETS.map((o) => ({ value: o.value.join(','), label: o.label, hint: o.hint })),
        initialValue: PRESETS[0]!.value.join(','),
      }),
    );
    apps = parseApps(v);
  }

  let database = given.database;
  if (!database) {
    database = answer(
      await p.select<Database>({
        message: 'Where does the database (PostgreSQL) run?',
        options: [
          {
            value: 'docker',
            label: 'In Docker',
            hint: given.dockerFound
              ? 'recommended: PostgreSQL and Mailpit, nothing else to install'
              : 'Docker is not installed yet: https://docs.docker.com/get-docker/',
          },
          {
            value: 'local',
            label: 'My own PostgreSQL',
            hint: 'installed on this machine, or a server: you give its address',
          },
        ],
        initialValue: given.dockerFound ? 'docker' : 'local',
      }),
    );
  }
  let databaseUrl = given.databaseUrl;
  if (database === 'local' && !databaseUrl) {
    const fallback = defaultDatabaseUrl(given.name ?? basename(resolve(dir)));
    const v = answer(
      await p.text({
        message: 'Its address (DATABASE_URL)',
        placeholder: fallback,
        defaultValue: fallback,
        validate: (value) =>
          !value?.trim() || isDatabaseUrl(value)
            ? undefined
            : 'postgresql://user:password@host:5432/database',
      }),
    );
    databaseUrl = v.trim() || fallback;
  }

  let install = given.install;
  if (install === undefined) {
    if (given.pnpm) {
      const v = answer(await p.confirm({ message: 'Install the packages now (pnpm install)?' }));
      install = v;
    } else {
      p.log.warn('pnpm is not installed, so the packages wait: npm install -g pnpm');
      install = false;
    }
  }

  let setup = given.setup;
  if (setup === undefined) {
    if (!install) setup = false;
    else if (database === 'docker' && !dockerRunning()) {
      p.log.warn(
        given.dockerFound
          ? 'Docker is not running: once it is, pnpm db:setup starts the database'
          : 'Once Docker is installed, pnpm db:setup starts the database',
      );
      setup = false;
    } else {
      setup = answer(
        await p.confirm({
          message:
            database === 'docker'
              ? 'Start the database now (Docker), with its tables and the first administrator?'
              : 'Set up the database now: its tables and the first administrator?',
        }),
      );
    }
  }

  let git = given.git;
  if (git === undefined) {
    if (given.gitFound) {
      const v = answer(await p.confirm({ message: 'Start a git repository?' }));
      git = v;
    } else git = false;
  }
  return { dir, title, apps, database, databaseUrl, install, setup, git };
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    allowNegative: true,
    options: {
      name: { type: 'string' },
      title: { type: 'string' },
      vendor: { type: 'string' },
      apps: { type: 'string' },
      env: { type: 'boolean' },
      db: { type: 'string' },
      'database-url': { type: 'string' },
      install: { type: 'boolean' },
      setup: { type: 'boolean' },
      git: { type: 'boolean' },
      yes: { type: 'boolean', short: 'y' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    process.stdout.write(`${HELP}\n`);
    return 0;
  }
  const color = colorWanted(process.env, process.stdout.isTTY);
  const interactive =
    !values.yes && Boolean(process.stdin.isTTY && process.stdout.isTTY) && !p.isCI();
  const dirArg = positionals[0];
  if (!interactive && !dirArg) {
    process.stdout.write(`${HELP}\n`);
    return 1;
  }

  try {
    const pnpm = has('pnpm');
    const gitFound = has('git');
    const apps = values.apps === undefined ? undefined : parseApps(values.apps);
    const urlArg = values['database-url'];
    if (urlArg !== undefined && !isDatabaseUrl(urlArg))
      throw new CreateAppError(`--database-url: "${urlArg}" is not a postgresql:// address`);
    if (values.db !== undefined && values.db !== 'docker' && values.db !== 'local')
      throw new CreateAppError('--db is docker or local');
    if (values.db === 'docker' && urlArg)
      throw new CreateAppError('--database-url is for --db local');
    const dbArg: Database | undefined = urlArg ? 'local' : values.db;
    const dockerFound = has('docker');
    const flagDefault = (v: boolean | undefined) => v ?? (values.yes ? true : false);

    process.stdout.write(`${banner({ color, version: ownVersion() })}\n`);
    let a: Answers;
    if (interactive) {
      p.intro('A new project');
      a = await ask({
        dir: dirArg,
        name: values.name,
        title: values.title,
        apps,
        database: dbArg,
        databaseUrl: urlArg,
        install: values.install,
        setup: values.setup,
        git: values.git,
        pnpm,
        gitFound,
        dockerFound,
      });
    } else {
      a = {
        dir: dirArg!,
        title: values.title,
        apps: apps ?? [...APP_NAMES],
        database: dbArg ?? 'docker',
        databaseUrl:
          dbArg === 'local'
            ? (urlArg ?? defaultDatabaseUrl(values.name ?? basename(resolve(dirArg!))))
            : undefined,
        install: flagDefault(values.install) && pnpm,
        setup: flagDefault(values.setup) && flagDefault(values.install) && pnpm,
        git: flagDefault(values.git) && gitFound,
      };
      if (flagDefault(values.install) && !pnpm)
        p.log.warn('pnpm is not installed, so the packages wait: npm install -g pnpm');
    }

    // A spinner draws over its own line: in a pipe or a CI log, plain lines instead.
    const s = process.stdout.isTTY
      ? p.spinner()
      : {
          start: (m: string) => p.log.step(m),
          stop: (m: string) => p.log.success(m),
          error: (m: string) => p.log.error(m),
        };
    s.start('Copying the starter');
    const target = createApp({
      targetDir: a.dir,
      name: values.name,
      title: a.title,
      apps: a.apps,
      database: a.database,
    });
    if (values.vendor) vendor({ root: target, from: values.vendor });
    s.stop(`Created ${relative(process.cwd(), target) || '.'} (${a.apps.join(' + ')})`);

    // Without Mailpit nothing catches emails: they stay unsent until SMTP or Resend is set.
    const env =
      values.env === false
        ? undefined
        : prepareEnv(target, {
            values:
              a.database === 'local' && a.databaseUrl
                ? { DATABASE_URL: a.databaseUrl, EMAIL_DRIVER: 'log' }
                : {},
          });
    if (env) p.log.success('apps/api/.env written with fresh secrets');

    let installed = false;
    if (a.install) {
      s.start('Installing the packages (pnpm install)');
      const r = await run('pnpm', ['install'], target);
      if (r.ok) s.stop('Packages installed');
      else {
        s.error('pnpm install failed: run it again inside the project');
        p.log.message(tail(r.output));
      }
      installed = r.ok;
    }

    let ready = false;
    if (a.setup && installed) {
      s.start(
        a.database === 'docker'
          ? 'Starting the database in Docker, its tables, the first administrator'
          : 'The database: its tables, the first administrator',
      );
      const r = await run('pnpm', ['db:setup'], target);
      if (r.ok) s.stop('Database ready');
      else {
        s.error('pnpm db:setup failed: fix what it says, then run it again in the project');
        p.log.message(tail(r.output));
      }
      ready = r.ok;
    }

    if (a.git) {
      const init = await run('git', ['init', '-q', '-b', 'main'], target);
      const add = init.ok && (await run('git', ['add', '-A'], target)).ok;
      const commit =
        add && (await run('git', ['commit', '-q', '-m', 'Start from create-rawasi'], target)).ok;
      if (commit) p.log.success('git repository started, with a first commit');
      else if (init.ok) p.log.warn('git repository started; commit the files yourself');
      else p.log.warn('git init failed');
    }

    const scope = scopeOf(values.name ?? basename(target));
    const steps = nextSteps({
      dir: relative(process.cwd(), target) || '.',
      apps: a.apps,
      database: a.database,
      installed,
      ready,
      vendored: Boolean(values.vendor),
    });
    p.note(steps.join('\n'), 'Next');
    if (env)
      p.log.info(
        `First administrator: ${env.adminEmail} / ${env.adminPassword}  (in apps/api/.env)`,
      );
    if (a.database === 'local')
      p.log.info(
        'Emails (invitations, reset codes) wait for SMTP_* or RESEND_API_KEY in apps/api/.env',
      );
    p.log.info(
      `Your packages: ${a.apps.map((x) => `${scope}/${x}`).join(', ')}. New features: pnpm rawasi make:module`,
    );
    p.outro(`Guides: ${DOCS}`);
    return 0;
  } catch (e) {
    if (e instanceof CreateAppError) {
      p.log.error(e.message);
      return 1;
    }
    throw e;
  }
}

void main().then((code) => {
  process.exitCode = code;
});
