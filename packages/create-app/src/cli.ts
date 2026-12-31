import { spawn, spawnSync } from 'node:child_process';
import {
  AI_AGENT_NAMES,
  AI_AGENTS,
  DEFAULT_AI_AGENTS,
  parseAgents,
  type AiAgent,
} from '@rawasi/make';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import * as p from '@clack/prompts';
import { vendor } from '@rawasi/make';
import { addFeatures, parseAddFeatures, withNeeds } from './add';
import { banner, colorWanted } from './brand';
import {
  APP_NAMES,
  type AppName,
  createApp,
  CreateAppError,
  type Database,
  databaseOf,
  DATABASES,
  DEFAULT_PORTS,
  defaultDatabaseUrl,
  type Engine,
  ENGINE_NAMES,
  engineOf,
  ENGINES,
  FEATURE_NAMES,
  type FeatureName,
  freePort,
  isDatabaseUrl,
  missingNeeds,
  nextSteps,
  nodeAtLeast,
  parseApps,
  parseEngine,
  parseFeatures,
  type Ports,
  portFree,
  prepareEnv,
  scopeOf,
} from './index';
import { type Merged, readManifest } from './merge';
import { checkUse, mysqlTables, useEngine } from './use';

const HELP = `create-rawasi [folder] [options]

Starts a new project from the Rawasi starter, a pnpm monorepo: the API (NestJS + Prisma), the
web app (React, Vite), the phone app (Expo) and the public site (React Router, the CMS's pages and
posts), with the features you keep (sign-in, people, roles and permissions; organizations;
subscriptions; the site's content), the packages they share, tests and CI. Run it with no options
in a terminal and it asks.

  --apps       the apps to keep: all (default), or some of api,web,mobile,site (the API comes
               with any choice)
  --features   the features to keep: all (default), none (the structure only: the apps and the
               API, no accounts), or some of
               accounts,organizations,billing,cms,marketing,follow-ups,approvals,
               payment-links,webhooks,places,audit,attachments,spreadsheets,invoicing,notifications,assistant,
               visitor-chat,articles,whatsapp,connections
               (accounts: sign-in, people, staff roles and permissions; organizations: each
               customer an organization with its members, roles, invitations and teams;
               billing: plans and subscriptions paid on the gateway's page; cms: the site's pages,
               posts and media,
               which the public site needs: without cms, the apps by default leave it out;
               marketing: the campaigns' pages, where each request came from and what it cost;
               follow-ups: who goes back to each request, on which day, and what was said;
               approvals: requests that others agree to, step by step; payment-links: amounts
               asked of customers, each paid from a link; webhooks: your other systems told of
               what happens, signed and tried again; places: countries, and the Kingdom's
               regions, governorates and cities in Arabic; audit: the activity log;
               attachments: files on any record; spreadsheets: lists in and out as Excel and CSV
               files; invoicing: tax invoices, credit notes and ZATCA;
               notifications: the bell, preferences and the log of messages sent; assistant: the
               AI assistant; visitor-chat: the site's chat with its visitors, answered by the AI
               model from what it publishes; articles: posts the AI model writes for the site on
               the days the team picks, checked; whatsapp: each organization's number and its
               conversations; connections: Claude, ChatGPT, Gemini and your other systems working
               in the app, each as the person who let it in).
               Every other one needs accounts, billing and whatsapp need organizations, marketing,
               visitor-chat and articles need cms
  --ai         the AI coding tools to write the rules and skills for, once installed: some of
               ${AI_AGENT_NAMES.join(',')} (default ${DEFAULT_AI_AGENTS.join(',')}), or none; later:
               pnpm rawasi ai:install
  --name       the root package's name (default: the folder's); its scope names the project's own
               packages: acme → @acme/api, @acme/web, @acme/mobile, @acme/shared…
  --title      the name the apps show (default: «التطبيق»)
  --engine     the database: postgresql (default), mysql or mariadb. The API's tables and their
               migrations are written for it, and CI and production run its image
  --db         where it runs while you develop: embedded (the default for PostgreSQL: the
               project's own, no Docker and nothing to install), docker (the default for MySQL and
               MariaDB: the database and Mailpit in containers) or local (yours, at --database-url)
  --database-url  your own database's address (default: postgresql://postgres:postgres@
               localhost:5432/<name>, or mysql://root:root@localhost:3306/<name>); implies
               --db local, and mysql:// implies --engine mysql
  --env        write apps/api/.env (with accounts, fresh secrets and the first administrator's
               password; on unless --no-env)
  --install    run pnpm install
  --setup      then pnpm db:setup: the database started, its tables and seed (with accounts, the
               first administrator)
  --git        start a git repository with a first commit
  -y, --yes    ask nothing: the folder must be given; --install, --setup and --git are on unless
               turned off (--no-install, --no-setup, --no-git)
  --vendor     pack the @rawasi packages from a built checkout of rawasijs/rawasi into the
               project's vendor/: install and CI then need no registry token

Needs Node.js 22.12 or newer, and pnpm (it offers to install pnpm when it is missing).

create-rawasi add <feature...> [--dir <project>]

Adds features to a project made without them (accounts, organizations, billing, cms, marketing,
follow-ups, approvals, payment-links, webhooks, places, audit, attachments, spreadsheets, invoicing, notifications, assistant, visitor-chat, articles, whatsapp,
connections; the ones they need come with them): the starter is made twice the way the project was, and what they
change between the two is merged into its files, its own changes kept (git merge-file; lines both
changed are marked <<<<<<< for you). New migrations run after the project's own, its .env gets the
settings it lacks, and pnpm install runs (--no-install skips it). In a project, pnpm rawasi add
<feature> runs this with the create-rawasi its project was made with.

create-rawasi use <mysql|mariadb> [--db docker|local] [--database-url <address>] [--dir <project>]

Moves a project to another database: from PostgreSQL to MySQL or MariaDB, or between those two. Its
schema is converted, its own models with the starter's; its migrations become one, in that
database's SQL, that makes every table (commit the old ones first); Docker, CI, production, the
scripts and apps/api/.env follow, the project's own changes kept as add keeps them. What was
written by hand for PostgreSQL (SQL in the code, a trigger, rows a migration inserted) is listed
for you. No data is moved: the old database keeps it. In a project: pnpm rawasi db use mysql.`;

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

/** A spinner draws over its own line: in a pipe or a CI log, plain lines instead. */
const progress = () =>
  process.stdout.isTTY
    ? p.spinner()
    : {
        start: (m: string) => p.log.step(m),
        stop: (m: string) => p.log.success(m),
        error: (m: string) => p.log.error(m),
      };

/** What a merge into a project leaves for its person to look at. */
function reportMerge(r: Merged) {
  if (r.conflicts.length)
    p.log.warn(
      `Merged with conflicts (both changed the same lines; look for <<<<<<<):\n${r.conflicts.join('\n')}`,
    );
  if (r.kept.length)
    p.log.warn(
      `Left as they are (removed or changed in the project, or newer than it):\n${r.kept.join('\n')}`,
    );
}

/** `pnpm install` in a project just changed; whether its packages are in. */
async function install(root: string): Promise<boolean> {
  const s = progress();
  s.start('Installing the packages it needs now (pnpm install)');
  const done = await run('pnpm', ['install'], root);
  if (done.ok) s.stop('Packages installed');
  else {
    s.error('pnpm install failed: run it again in the project');
    p.log.message(tail(done.output));
  }
  return done.ok;
}

/** `create-rawasi add <feature...>`: the features (and what they need) merged into a project. */
async function add(
  names: string[],
  o: { dir?: string; install?: boolean; interactive: boolean },
): Promise<number> {
  const root = resolve(o.dir ?? '.');
  try {
    const features = parseAddFeatures(names);
    const manifest = readManifest(root);
    const adding = withNeeds([...manifest.features, ...features]).filter(
      (f) => !manifest.features.includes(f),
    );
    if (adding.length === 0) {
      p.log.info(`${basename(root)} has ${features.join(', ')} already`);
      return 0;
    }
    p.intro(`Adding ${adding.join(', ')} to ${basename(root)}`);
    const needed = adding.filter((f) => !features.includes(f));
    if (needed.length)
      p.log.info(
        `${needed.join(', ')} come${needed.length === 1 ? 's' : ''} too: what you asked for needs it`,
      );
    // The feature alone in `git diff` afterwards: the project's own changes committed first.
    const status = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
    if (status.status === 0 && status.stdout.trim())
      p.log.warn('Uncommitted changes: commit them first, and git diff shows the feature alone');
    const own = ownVersion();
    if (own && own !== manifest.version)
      p.log.warn(
        `It was made with ${manifest.version}; this is ${own}'s starter (pnpm rawasi add uses the project's own)`,
      );
    if (o.interactive) {
      const go = answer(
        await p.confirm({
          message: 'Merge them in? Your own changes stay; git diff shows everything after',
        }),
      );
      if (!go) return 0;
    }
    const s = progress();
    s.start('Making the starter without and with them, and merging the difference in');
    const r = addFeatures({ root, features });
    s.stop(
      `Added ${r.added.join(', ')}: ${r.written.length} files written, ${r.merged.length} merged`,
    );
    reportMerge(r);
    if (r.migrations.length) p.log.info(`New migrations:\n${r.migrations.join('\n')}`);
    if (r.env.length) p.log.info(`apps/api/.env: ${r.env.join(', ')} added`);
    if (r.admin)
      p.log.info(`First administrator: ${r.admin.email} / ${r.admin.password}  (in apps/api/.env)`);
    const installed = o.install !== false && (await install(root));
    p.note(
      [
        ...(installed ? [] : ['pnpm install']),
        'pnpm db:setup   # the new tables (and the first administrator)',
        'pnpm verify     # everything, with the new features',
      ].join('\n'),
      'Next',
    );
    p.outro('Review the change: git diff');
    return r.conflicts.length ? 1 : 0;
  } catch (e) {
    if (e instanceof CreateAppError) {
      p.log.error(e.message);
      return 1;
    }
    throw e;
  }
}

/** `create-rawasi use <engine>`: a project moved to another database. */
async function use(
  names: string[],
  o: {
    dir?: string;
    /** `--db`, as typed. */
    db?: string;
    databaseUrl?: string;
    install?: boolean;
    interactive: boolean;
  },
): Promise<number> {
  const root = resolve(o.dir ?? '.');
  try {
    if (names.length !== 1)
      throw new CreateAppError('Name the database to move the project to: mysql or mariadb');
    const engine = parseEngine(names[0]!);
    const manifest = readManifest(root);
    const place = placeOf(o.db, o.databaseUrl);
    const usual = checkUse(manifest, { engine, database: place, databaseUrl: o.databaseUrl });
    const [from, to] = [ENGINES[manifest.engine!].label, ENGINES[engine].label];
    p.intro(`Moving ${basename(root)} from ${from} to ${to}`);
    const uncommitted = (path: string) => {
      const args = ['status', '--porcelain', '--', path];
      const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
      return r.status !== 0 || r.stdout.trim() !== '';
    };
    if (uncommitted('apps/api/prisma'))
      throw new CreateAppError(
        'Commit apps/api/prisma first: its migrations are replaced, and git is what keeps them',
      );
    if (uncommitted('.'))
      p.log.warn('Uncommitted changes: commit them first, and git diff shows the move alone');

    // What cannot move says so now, before anything is asked, stopped or written.
    const tables = mysqlTables(root);

    const { database, databaseUrl } =
      o.interactive && !place
        ? await askDatabase(engine, { name: basename(root), dockerFound: has('docker') })
        : { database: usual, databaseUrl: o.databaseUrl };
    if (o.interactive) {
      const go = answer(
        await p.confirm({
          message: `Move it? Your changes stay, no data is moved (${from} keeps it), and git diff shows everything after`,
        }),
      );
      if (!go) return 0;
    }

    // Its own scripts will not know the old database: it stops while they do. Its data stays.
    if (manifest.database !== 'local') {
      const stopped = await (manifest.database === 'embedded'
        ? run('pnpm', ['db:stop'], root)
        : run('docker', ['compose', 'down'], root));
      if (!stopped.ok) p.log.warn(`${from} was not stopped: ${tail(stopped.output, 1)}`);
    }
    const ports = await choosePorts(
      engine,
      database,
      manifest.database === 'docker' ? { ...DEFAULT_PORTS, ...manifest.ports } : undefined,
    );

    const s = progress();
    s.start(`Making the starter on ${from} and on ${to}, and merging the difference in`);
    const r = useEngine({ root, engine, database, databaseUrl, ports, tables });
    s.stop(`On ${to}: ${r.written.length} files written, ${r.merged.length} merged`);
    reportMerge(r);
    if (r.migration)
      p.log.info(`One migration makes every table, the old ones are in git:\n${r.migration}`);
    if (r.env)
      p.log.info(`apps/api/.env: DATABASE_URL is ${to}'s, the old address in a comment above it`);
    if (r.byHand.length) p.log.warn(`Yours to move, written for ${from}:\n${r.byHand.join('\n')}`);

    const installed = o.install !== false && (await install(root));
    // What AI coding tools read is written from the texts that just changed.
    if (installed && manifest.ai?.length) {
      const updated = await run('pnpm', ['exec', 'rawasi', 'ai:update'], root);
      if (!updated.ok) p.log.warn('The AI tools’ rules were not updated: pnpm rawasi ai:update');
    }
    p.note(
      [
        ...(installed ? [] : ['pnpm install']),
        `pnpm db:setup   # ${to}, with the tables and the first records`,
        'pnpm verify     # everything, on it',
      ].join('\n'),
      'Next',
    );
    const kept = {
      embedded: existsSync(join(root, '.data')) ? 'in .data/postgres' : '',
      docker: 'in its Docker volume',
      local: 'on its server',
    }[manifest.database];
    p.log.info(`No data was moved${kept ? `: ${from}'s is ${kept}` : ''}`);
    p.outro('Review the change: git diff');
    return r.conflicts.length ? 1 : 0;
  } catch (e) {
    if (e instanceof CreateAppError) {
      p.log.error(e.message);
      return 1;
    }
    throw e;
  }
}

function emptyOrMissing(dir: string): boolean {
  const path = resolve(dir);
  return !existsSync(path) || readdirSync(path).length === 0;
}

/** `--db` as typed: where the database runs; an address is a server of one's own. */
function placeOf(db: string | undefined, url: string | undefined): Database | undefined {
  if (db !== undefined && !(DATABASES as readonly string[]).includes(db))
    throw new CreateAppError(
      `--db says where the database runs: ${DATABASES.join(', ')} (which one: --engine ${ENGINE_NAMES.join('|')})`,
    );
  if (db && db !== 'local' && url) throw new CreateAppError('--database-url is for --db local');
  return url ? 'local' : (db as Database | undefined);
}

/** The answer, or the end on Ctrl+C. */
function answer<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) {
    p.cancel('Nothing was created.');
    process.exit(0);
  }
  return value as Exclude<T, symbol>;
}

/** What each feature brings, as the question shows it. */
const FEATURE_CHOICES: Record<FeatureName, { label: string; hint: string }> = {
  accounts: {
    label: 'Accounts',
    hint: 'sign-in, people, staff roles and permissions, password resets, two-step sign-in',
  },
  organizations: {
    label: 'Organizations',
    hint: 'each customer an organization: its members, roles, invitations and teams',
  },
  billing: {
    label: 'Subscriptions',
    hint: 'plans, paying on the gateway’s page, renewals and invoices',
  },
  cms: {
    label: 'Site content (CMS)',
    hint: 'pages, posts, media and menus; the public site shows them',
  },
  marketing: {
    label: 'Marketing',
    hint: 'campaign pages, where each visit and request came from, ad spend and what it brought',
  },
  'follow-ups': {
    label: 'Follow-ups',
    hint: 'who goes back to each request and on which day, the notes on it, and what waits today',
  },
  approvals: {
    label: 'Approvals',
    hint: 'requests that others agree to, step by step: who decides, over which amount, and who stands in',
  },
  'payment-links': {
    label: 'Payment links',
    hint: 'an amount asked of a customer, paid from a link through your gateway; refunds and receipts',
  },
  webhooks: {
    label: 'Webhooks',
    hint: 'your other systems told of what happens (a link paid, a record added): signed, tried again',
  },
  places: {
    label: 'Countries and Saudi cities',
    hint: 'and the regions and governorates, in Arabic and in English, seeded; a picker for each',
  },
  audit: {
    label: 'Activity log',
    hint: 'who changed what and when, recorded by every module, generated ones too',
  },
  attachments: {
    label: 'Attachments',
    hint: 'PDFs and images on any record, in every generated form',
  },
  spreadsheets: {
    label: 'Excel and CSV',
    hint: 'every generated list exported, and imported from a file: checked row by row, a million of them',
  },
  invoicing: {
    label: 'Tax invoices and ZATCA',
    hint: 'invoices and credit notes, numbered, with the QR; phase 2 signing, clearing and reporting',
  },
  notifications: {
    label: 'Notifications',
    hint: 'the bell, what each person turns off by channel, the log of every message sent',
  },
  assistant: {
    label: 'AI assistant',
    hint: 'asks the API as the person, answers in their words; changes only on their Yes',
  },
  'visitor-chat': {
    label: 'Chat for the site’s visitors',
    hint: 'the AI model answers from what the site publishes; a name and a mobile become a message',
  },
  articles: {
    label: 'Articles that write themselves',
    hint: 'the AI model drafts posts from the site’s pages, links and topics; checked, then published by a person',
  },
  whatsapp: {
    label: 'WhatsApp',
    hint: 'each organization’s own number: its customers’ conversations and the replies',
  },
  connections: {
    label: 'Connected programs',
    hint: 'Claude, ChatGPT and Gemini over MCP, API keys for other systems, and the log of what each did',
  },
};

/** How much the project starts with, before (or instead of) choosing the features one by one. */
type Level = 'all' | 'accounts' | 'none' | 'pick';
const LEVELS: { value: Level; label: string; hint: string }[] = [
  {
    value: 'all',
    label: 'Everything',
    hint: 'accounts, organizations, subscriptions, the site’s content, marketing, follow-ups, approvals, payment links, countries and cities, the log, attachments, Excel and CSV, invoices, notifications, the assistant, the site’s chat, its articles, WhatsApp, connected programs',
  },
  {
    value: 'accounts',
    label: 'Accounts only',
    hint: 'sign-in, people, staff roles and permissions: the rest added later',
  },
  {
    value: 'none',
    label: 'The structure only',
    hint: 'the apps and the API, no accounts: features added later',
  },
  { value: 'pick', label: 'Let me choose', hint: 'feature by feature' },
];
const LEVEL_FEATURES: Record<Exclude<Level, 'pick'>, FeatureName[]> = {
  all: [...FEATURE_NAMES],
  accounts: ['accounts'],
  none: [],
};

interface Answers {
  dir: string;
  /** The AI coding tools to write the project's rules for (`rawasi ai:install`). */
  ai: AiAgent[];
  title?: string;
  apps: AppName[];
  features: FeatureName[];
  engine: Engine;
  database: Database;
  databaseUrl?: string;
  install: boolean;
  setup: boolean;
  git: boolean;
}

/** What each database brings, as the question shows it. */
const ENGINE_HINTS: Record<Engine, string> = {
  postgresql: 'recommended: it comes inside the project, no Docker and nothing to install',
  mysql: '8.0.21 or newer: in Docker, or yours',
  mariadb: '10.6 or newer: in Docker, or yours',
};

/** Whether Docker answers (installed is not enough: Docker Desktop may be closed). */
const dockerRunning = () =>
  spawnSync('docker', ['info'], { stdio: 'ignore', shell: process.platform === 'win32' }).status ===
  0;

/** Where the database runs while the project is developed, and the address of one of its own. */
async function askDatabase(
  engine: Engine,
  given: { database?: Database; databaseUrl?: string; name: string; dockerFound: boolean },
): Promise<{ database: Database; databaseUrl?: string }> {
  const { label, databases } = ENGINES[engine];
  const choices: { value: Database; label: string; hint: string }[] = [
    {
      value: 'embedded',
      label: 'Inside the project',
      hint: 'recommended: no Docker, nothing to install, its data in .data/',
    },
    {
      value: 'docker',
      label: 'In Docker',
      hint: given.dockerFound
        ? `${label}, and Mailpit to read the emails`
        : 'Docker is not installed yet: https://docs.docker.com/get-docker/',
    },
    {
      value: 'local',
      label: `My own ${label}`,
      hint: 'installed on this machine, or a server: you give its address',
    },
  ];
  const database =
    given.database ??
    answer(
      await p.select<Database>({
        message: `Where does ${label} run?`,
        options: choices.filter((c) => databases.includes(c.value)),
        initialValue: databases[0],
      }),
    );
  if (database !== 'local' || given.databaseUrl)
    return { database, databaseUrl: given.databaseUrl };
  const fallback = defaultDatabaseUrl(given.name, engine);
  const v = answer(
    await p.text({
      message: 'Its address (DATABASE_URL)',
      placeholder: fallback,
      defaultValue: fallback,
      validate: (value) =>
        !value?.trim() || isDatabaseUrl(value, engine) ? undefined : `Like ${fallback}`,
    }),
  );
  return { database, databaseUrl: v.trim() || fallback };
}

async function ask(given: {
  dir?: string;
  name?: string;
  title?: string;
  apps?: AppName[];
  features?: FeatureName[];
  engine?: Engine;
  database?: Database;
  databaseUrl?: string;
  install?: boolean;
  setup?: boolean;
  git?: boolean;
  ai?: AiAgent[];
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

  let features = given.features;
  if (!features) {
    const level = answer(
      await p.select<Level>({
        message: 'What does it start with?',
        options: LEVELS,
        initialValue: 'all',
      }),
    );
    features =
      level === 'pick'
        ? answer(
            await p.multiselect<FeatureName>({
              message: 'Which features? (space to choose, enter to go on)',
              options: FEATURE_NAMES.map((f) => ({ value: f, ...FEATURE_CHOICES[f] })),
              initialValues: [...FEATURE_NAMES],
              required: false,
            }),
          )
        : LEVEL_FEATURES[level];
  }
  // The public site shows the CMS's content: it stays with the site.
  if (apps.includes('site') && !features.includes('cms')) {
    p.log.warn(
      'The public site shows the CMS’s content: the CMS stays (leave the site out to drop it)',
    );
    features = FEATURE_NAMES.filter((f) => f === 'cms' || features!.includes(f));
  }
  // A feature another one needs stays with it (subscriptions are an organization's, and the
  // organizations and the site's content are edited by people who sign in).
  for (let missing = missingNeeds(features); missing.length > 0; missing = missingNeeds(features)) {
    const { feature, needs } = missing[0]!;
    p.log.warn(
      `${FEATURE_CHOICES[feature].label} need ${FEATURE_CHOICES[needs].label}: ${needs} stays`,
    );
    features = FEATURE_NAMES.filter((f) => f === needs || features!.includes(f));
  }

  // Only PostgreSQL comes inside a project: asked for that, there is nothing to choose.
  const engine =
    given.engine ??
    (given.database === 'embedded'
      ? 'postgresql'
      : answer(
          await p.select<Engine>({
            message: 'Which database?',
            options: ENGINE_NAMES.map((e) => ({
              value: e,
              label: ENGINES[e].label,
              hint: ENGINE_HINTS[e],
            })),
            initialValue: 'postgresql',
          }),
        ));
  const { database, databaseUrl } = await askDatabase(engine, {
    database: given.database && databaseOf(engine, given.database),
    databaseUrl: given.databaseUrl,
    name: given.name ?? basename(resolve(dir)),
    dockerFound: given.dockerFound,
  });

  let install = given.install;
  if (install === undefined) {
    // Without pnpm (offered first, and turned down) the packages wait: offerPnpm said so.
    if (given.pnpm) {
      const v = answer(await p.confirm({ message: 'Install the packages now (pnpm install)?' }));
      install = v;
    } else install = false;
  }

  let setup = given.setup;
  if (setup === undefined) {
    if (!install) setup = false;
    else {
      setup = answer(
        await p.confirm({
          message:
            database === 'embedded'
              ? 'Set up the database now: PostgreSQL in the project, its tables and the first administrator?'
              : database === 'docker'
                ? 'Start the database now (Docker), with its tables and the first administrator?'
                : 'Set up the database now: its tables and the first administrator?',
        }),
      );
      // Docker must answer before the database can start in it: wait for the person, or skip.
      while (setup && database === 'docker' && !dockerRunning()) {
        const next = answer(
          await p.select({
            message: given.dockerFound
              ? 'Docker is not running: start Docker Desktop (or the docker service), then try again'
              : 'Docker is not installed: https://docs.docker.com/get-docker/',
            options: [
              { value: 'retry', label: 'Try again' },
              { value: 'skip', label: 'Skip: pnpm db:setup later' },
            ],
          }),
        );
        if (next === 'skip') setup = false;
      }
    }
  }

  // What AI coding tools read: written once the packages (and their guidelines) are installed.
  let ai = given.ai;
  if (ai === undefined) {
    ai = install
      ? answer(
          await p.multiselect({
            message:
              'Which AI coding tools do you use? (their rules and skills are written for them)',
            options: AI_AGENT_NAMES.map((a) => ({ value: a, label: a, hint: AI_AGENTS[a] })),
            initialValues: [...DEFAULT_AI_AGENTS],
            required: false,
          }),
        )
      : [];
  }

  let git = given.git;
  if (git === undefined) {
    if (given.gitFound) {
      const v = answer(await p.confirm({ message: 'Start a git repository?' }));
      git = v;
    } else git = false;
  }
  return { dir, title, apps, features, engine, database, databaseUrl, install, setup, git, ai };
}

/** pnpm is missing: offer to install it (npm install -g); returns whether it is there now. */
async function offerPnpm(): Promise<boolean> {
  const install = answer(
    await p.confirm({ message: 'pnpm is not installed. Install it now (npm install -g pnpm@10)?' }),
  );
  if (!install) {
    p.log.warn('The packages wait for pnpm: npm install -g pnpm@10');
    return false;
  }
  const r = await run('npm', ['install', '-g', 'pnpm@10'], process.cwd());
  if (r.ok && has('pnpm')) {
    p.log.success('pnpm installed');
    return true;
  }
  p.log.error('npm could not install pnpm:');
  p.log.message(tail(r.output));
  p.log.warn('Try sudo npm install -g pnpm@10, or corepack enable pnpm, then pnpm install');
  return false;
}

/** Free ports for the database's services, the starter's when nothing holds them; `mail`'s stay. */
async function choosePorts(
  engine: Engine,
  database: Database,
  mail?: Required<Pick<Ports, 'smtp' | 'mailpit'>>,
): Promise<Ports> {
  const pick = async (what: string, starter: number): Promise<number> => {
    const port = await freePort(starter);
    if (port === undefined) return starter;
    if (port !== starter) p.log.info(`Port ${starter} is taken here: ${what} gets ${port}`);
    return port;
  };
  if (database === 'embedded')
    return { embedded: await pick('the database', DEFAULT_PORTS.embedded) };
  const { label, port, portKey } = ENGINES[engine];
  if (database === 'docker')
    return {
      [portKey]: await pick(`Docker's ${label}`, port),
      smtp: mail?.smtp ?? (await pick("Mailpit's SMTP", DEFAULT_PORTS.smtp)),
      mailpit: mail?.mailpit ?? (await pick("Mailpit's page", DEFAULT_PORTS.mailpit)),
    };
  return {};
}

/** The apps' own ports (`pnpm dev`): a warning for each one something else holds. */
async function warnBusy(apps: readonly AppName[]) {
  const ports: [AppName, number][] = [
    ['api', 3000],
    ['web', 5173],
    ['site', 5174],
  ];
  for (const [app, port] of ports)
    if (apps.includes(app) && !(await portFree(port)))
      p.log.warn(`Port ${port} is in use here: stop what uses it before pnpm dev (the ${app})`);
}

/** Opens `url` in the browser, when this computer has a way to. */
function openUrl(url: string) {
  const [cmd, args] =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '', url]]
        : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true })
    .on('error', () => undefined)
    .unref();
}

/** Whether `url` answers within a minute. */
async function answers(url: string): Promise<boolean> {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(url, { signal: AbortSignal.timeout(1000) });
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  return false;
}

/** `pnpm dev` in the project, in this terminal, until Ctrl+C; the web app opens once it answers. */
function startDev(target: string, apps: readonly AppName[]): Promise<number> {
  const child = spawn('pnpm', ['dev'], {
    cwd: target,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  const page = apps.includes('web') ? 'http://localhost:5173' : 'http://localhost:3000/docs';
  void answers(page).then((up) => up && openUrl(page));
  return new Promise((done) => {
    child.on('error', () => done(1));
    child.on('close', (code) => done(code ?? 0));
  });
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
      features: { type: 'string' },
      ai: { type: 'string' },
      env: { type: 'boolean' },
      engine: { type: 'string' },
      db: { type: 'string' },
      'database-url': { type: 'string' },
      install: { type: 'boolean' },
      setup: { type: 'boolean' },
      git: { type: 'boolean' },
      dir: { type: 'string' },
      yes: { type: 'boolean', short: 'y' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    process.stdout.write(`${HELP}\n`);
    return 0;
  }
  if (!nodeAtLeast(process.versions.node)) {
    process.stderr.write(
      `create-rawasi needs Node.js 22.12 or newer (this is ${process.versions.node}): https://nodejs.org\n`,
    );
    return 1;
  }
  const color = colorWanted(process.env, process.stdout.isTTY);
  const interactive =
    !values.yes && Boolean(process.stdin.isTTY && process.stdout.isTTY) && !p.isCI();
  if (positionals[0] === 'add') {
    process.stdout.write(`${banner({ color, version: ownVersion() })}\n`);
    return add(positionals.slice(1), { dir: values.dir, install: values.install, interactive });
  }
  if (positionals[0] === 'use') {
    process.stdout.write(`${banner({ color, version: ownVersion() })}\n`);
    return use(positionals.slice(1), {
      dir: values.dir,
      db: values.db,
      databaseUrl: values['database-url'],
      install: values.install,
      interactive,
    });
  }
  const dirArg = positionals[0];
  if (!interactive && !dirArg) {
    process.stdout.write(`${HELP}\n`);
    return 1;
  }

  try {
    let pnpm = has('pnpm');
    const gitFound = has('git');
    const apps = values.apps === undefined ? undefined : parseApps(values.apps);
    const features = values.features === undefined ? undefined : parseFeatures(values.features);
    const ai =
      values.ai === undefined ? undefined : values.ai === 'none' ? [] : parseAgents(values.ai);
    const urlArg = values['database-url'];
    const urlEngine = urlArg === undefined ? undefined : engineOf(urlArg);
    if (urlArg !== undefined && !urlEngine)
      throw new CreateAppError(
        `--database-url: "${urlArg}" is not a postgresql:// or mysql:// address`,
      );
    const engineArg = values.engine === undefined ? urlEngine : parseEngine(values.engine);
    if (urlArg !== undefined && engineArg && !isDatabaseUrl(urlArg, engineArg))
      throw new CreateAppError(
        `--database-url: "${urlArg}" is not an address of ${ENGINES[engineArg].label}`,
      );
    const dbArg = placeOf(values.db, urlArg);
    if (engineArg) databaseOf(engineArg, dbArg);
    const dockerFound = has('docker');
    const flagDefault = (v: boolean | undefined) => v ?? (values.yes ? true : false);

    process.stdout.write(`${banner({ color, version: ownVersion() })}\n`);
    let a: Answers;
    if (interactive) {
      p.intro('A new project');
      if (!pnpm && values.install !== false) pnpm = await offerPnpm();
      a = await ask({
        dir: dirArg,
        name: values.name,
        title: values.title,
        apps,
        features,
        engine: engineArg,
        database: dbArg,
        databaseUrl: urlArg,
        install: values.install,
        setup: values.setup,
        git: values.git,
        ai,
        pnpm,
        gitFound,
        dockerFound,
      });
    } else {
      const engine = engineArg ?? 'postgresql';
      a = {
        dir: dirArg!,
        title: values.title,
        // The public site shows the CMS's content: without it, the site is not among the defaults.
        apps:
          apps ?? APP_NAMES.filter((x) => x !== 'site' || !features || features.includes('cms')),
        features: features ?? [...FEATURE_NAMES],
        engine,
        database: databaseOf(engine, dbArg),
        databaseUrl:
          dbArg === 'local'
            ? (urlArg ?? defaultDatabaseUrl(values.name ?? basename(resolve(dirArg!)), engine))
            : undefined,
        install: flagDefault(values.install) && pnpm,
        setup: flagDefault(values.setup) && flagDefault(values.install) && pnpm,
        git: flagDefault(values.git) && gitFound,
        ai: ai ?? [...DEFAULT_AI_AGENTS],
      };
      if (flagDefault(values.install) && !pnpm)
        p.log.warn('pnpm is not installed, so the packages wait: npm install -g pnpm');
    }

    const s = progress();
    const ports = await choosePorts(a.engine, a.database);
    await warnBusy(a.apps);
    s.start('Copying the starter');
    const target = createApp({
      targetDir: a.dir,
      name: values.name,
      title: a.title,
      apps: a.apps,
      features: a.features,
      engine: a.engine,
      database: a.database,
      ports,
    });
    if (values.vendor) vendor({ root: target, from: values.vendor });
    const left = FEATURE_NAMES.filter((f) => !a.features.includes(f));
    const kept =
      a.features.length === 0
        ? ', the structure only'
        : left.length
          ? `, without ${left.join(' and ')}`
          : '';
    s.stop(
      `Created ${relative(process.cwd(), target) || '.'} (${a.apps.join(' + ')} on ${ENGINES[a.engine].label}${kept})`,
    );

    // The database's address in .env (the example already names the project's own or Docker's).
    const env =
      values.env === false
        ? undefined
        : prepareEnv(target, {
            values: a.database === 'local' && a.databaseUrl ? { DATABASE_URL: a.databaseUrl } : {},
          });
    if (env) p.log.success(`apps/api/.env written${env.admin ? ' with fresh secrets' : ''}`);
    const accounts = a.features.includes('accounts');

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

    // What AI coding tools read, from the packages just installed, before Prettier lays it out.
    if (a.ai.length > 0) {
      if (installed) {
        const r = await run(
          'pnpm',
          ['exec', 'rawasi', 'ai:install', '--agents', a.ai.join(',')],
          target,
        );
        if (r.ok) p.log.success(`Rules and skills written for ${a.ai.join(', ')}`);
        else {
          p.log.warn(
            'The AI tools’ rules were not written: run pnpm rawasi ai:install in the project',
          );
          p.log.message(tail(r.output));
        }
      } else p.log.info('Once installed: pnpm rawasi ai:install (the rules for your AI tools)');
    }

    // The starter's lines were laid out for `@starter`: a longer or shorter name moves some past
    // Prettier's width, or back under it. The project's own Prettier lays them out again.
    let formatted = false;
    if (installed) {
      s.start("Laying out the code for the project's name (Prettier)");
      const r = await run('pnpm', ['exec', 'prettier', '--write', '.'], target);
      if (r.ok) s.stop('Code laid out');
      else {
        s.error('Prettier could not lay out the code: run pnpm format inside the project');
        p.log.message(tail(r.output));
      }
      formatted = r.ok;
    }

    let ready = false;
    if (a.setup && installed) {
      const seeded = accounts ? 'its tables, the first administrator' : 'its tables';
      s.start(
        a.database === 'embedded'
          ? `Starting the project's PostgreSQL, ${seeded}`
          : a.database === 'docker'
            ? `Starting ${ENGINES[a.engine].label} in Docker, ${seeded}`
            : `The database: ${seeded}`,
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
      engine: a.engine,
      database: a.database,
      installed,
      formatted,
      ready,
      vendored: Boolean(values.vendor),
      accounts,
    });
    p.note(steps.join('\n'), 'Next');
    if (env?.admin)
      p.log.info(
        `First administrator: ${env.admin.email} / ${env.admin.password}  (in apps/api/.env)`,
      );
    const sent = !accounts
      ? 'what the app sends'
      : a.features.includes('organizations')
        ? 'invitations, reset codes'
        : 'reset codes';
    p.log.info(
      a.database === 'docker'
        ? `Emails (${sent}): Mailpit, http://localhost:${ports.mailpit ?? DEFAULT_PORTS.mailpit}`
        : `Emails and SMS codes (${sent}) print in the API's terminal until SMTP_* or RESEND_API_KEY is set in apps/api/.env`,
    );
    if (a.database === 'embedded' && ready)
      p.log.info('PostgreSQL runs in the background (.data/postgres): pnpm db:stop stops it');
    p.log.info(
      `Your packages: ${a.apps.map((x) => `${scope}/${x}`).join(', ')}. New features: ${
        accounts ? 'pnpm rawasi make:module' : 'pnpm rawasi add accounts, then make:module'
      }`,
    );
    p.outro(`Guides: ${DOCS}`);
    // Ready to run: offer to start it here, and open the web app (or the API's docs) once it answers.
    if (interactive && ready) {
      const start = answer(await p.confirm({ message: 'Start it now (pnpm dev)?' }));
      if (start) return startDev(target, a.apps);
    }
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
