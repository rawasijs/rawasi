import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { addCommand, useCommand } from './add';
import { apiRoot } from './ask';
import { FIELD_TYPES } from './fields';
import { prismaReadOnly } from './dev-mcp';
import { serveDevMcp } from './dev-mcp-server';
import { menu } from './menu';
import { checkProject, formatChecks } from './doctor';
import { connect } from 'node:net';
import * as p from '@clack/prompts';
import {
  AI_AGENT_NAMES,
  AI_AGENTS,
  aiInstall,
  DEFAULT_AI_AGENTS,
  parseAgents,
  savedAgents,
  type AiAgent,
  DATA_DIR,
  dbStart,
  dbStatus,
  dbStop,
  factoryNotes,
  makeFactory,
  makeJob,
  makeModule,
  MakeError,
  makePage,
  removeModule,
  vendor,
  vendorOff,
} from './index';

const HELP = `rawasi (in a terminal: a menu that asks) | rawasi make:module <resource> … | rawasi make:job <name> --module <module> … | rawasi make:factory <table> | rawasi remove:module <resource> | rawasi add <feature> | rawasi ai:install | rawasi ai:update | rawasi db start|stop|status | rawasi db use <mysql|mariadb> | rawasi doctor

rawasi make:module <resource> [--fields "<name:type[?]> …"] [--singular <word>] [--label-ar <text>]
                   [--labels-ar "<field>=<label>, …"]

Writes a whole feature into this project, in the shape of the users module: Prisma model and
migration (in the SQL of the project's database: PostgreSQL, MySQL or MariaDB), repository,
service, controller, DTOs, permissions (<resource>:view|create|update|delete), a service spec, an
e2e spec and made-up rows in Arabic (prisma/demo/modules/<module>.ts, for pnpm db:demo: each value
chosen by its field's name). With the spreadsheets feature, also <module>.sheet.ts: the list
exported as Excel or CSV (GET /<resource>/export) and imported from a file.

  <resource>   plural, kebab-case: invoices, invoice-items
  --fields     default "name:string"; types: ${FIELD_TYPES.join(', ')}; "?" makes it optional
               a reference: <name>Id:ref:<module> (propertyId:ref:properties): a foreign key,
               checked on create and update, and parents made in the e2e spec
               a fixed list: <name>:enum:a|b|c (kind:enum:apartment|shop|office): an enum in
               the database, the values in <module>.enums.ts, @IsIn on input, filterable
               a Saudi mobile: <name>:mobile (phone:mobile): any local form stored as
               +966551234567, anything else a 400, searched by its digits
  --singular   for irregular plurals (people → person)
  --label-ar   the name in Arabic for the role editor
  --labels-ar  its fields in Arabic, the headers of its files (and make:page's labels, unless given
               there): "number=رقم الفاتورة, status.draft=مسودة"

Example:
  pnpm rawasi make:module invoices --fields "number:string amount:money dueDate:date? isPaid:boolean customerId:uuid" --label-ar "الفواتير"

rawasi make:job <name> --module <module> [--data "<name:type[?]> …"] [--cron "<cron>"]

Writes a background job into a module: its definition, its handler (registered in the module) and
a spec; --cron also schedules it (Asia/Riyadh) in src/jobs/schedules.ts.

  <name>     kebab-case, a verb first: send-receipt, release-deposits
  --data     the payload's fields (ids and small values); no datetime: a payload is JSON

Example:
  pnpm rawasi make:job send-receipt --module invoices --data "invoiceId:uuid"
  pnpm rawasi make:job release-deposits --module invoices --cron "0 * * * *"

rawasi make:factory <table>

Made-up records for a table this project has already (make:module writes a new module's with it),
read from prisma/schema.prisma: prisma/demo/modules/<table>.ts says how one looks, each value
chosen by its column's name and type. pnpm db:demo adds some where there are none, and your tests
make theirs with it. A column nothing tells of is left empty, and listed.

  <table>    the table, or its model: lease_items, LeaseItem

Example:
  pnpm rawasi make:factory lease_items

rawasi remove:module <resource> [--singular <word>]

Takes a module make:module wrote back out: its folder, e2e spec, made-up data, registration,
permissions, schedules and model (with its enums), and adds two migrations: one drops its table and
data, one takes its permission keys off every role. Committed migrations are never edited. Refuses
while another model points at it or other code still uses it. Read the drop migration before
pnpm db:migrate.

rawasi make:page <resource> [--label-ar <title>] [--labels-ar "<field>=<label>, …"] [--singular <word>]

In a monorepo made by create-rawasi, after the module exists in apps/api/openapi.json (pnpm
api:types): the module's screens in the web and phone apps it has, read from the API's document. The types and the
client's routes, the form's checks (packages/shared, with a test), the Arabic words, the web app's
list (search, filters, paging) and a full-width page for each record (the form, the save bar, delete),
with their routes, menu link and test, and the phone's list and form screens (hooks, slice, test, a
link under «المزيد»). Each control follows its field:
text, numbers, money, yes/no, dates, a fixed list, a Saudi mobile, a picker for a ref.

  --label-ar   the page's title (default: the module's Arabic name in the permission catalog)
  --labels-ar  field labels, and an enum's values: "number=رقم الفاتورة, status.draft=مسودة";
               the rest stay in English in packages/strings/src/ar.ts until written

Example:
  pnpm rawasi make:page invoices --labels-ar "number=رقم الفاتورة, amount=المبلغ, dueDate=تاريخ الاستحقاق"

rawasi add <feature…> [--from <rawasi checkout>] [--yes]

Adds features this project was made without: accounts, organizations, billing, cms, marketing,
follow-ups, approvals, payment-links, webhooks, places, audit, attachments, spreadsheets, invoicing, notifications, assistant, visitor-chat, articles, whatsapp
or connections (the ones they need come with them), from the create-rawasi it was made with. The starter
is made twice the way the project was, without and with them, and the difference is merged into the
project's files, its own changes kept (git merge-file; lines both changed are marked <<<<<<<). New
migrations run after the project's own; apps/api/.env gets the settings it lacks; then pnpm
install. After it: pnpm db:setup, pnpm verify, and git diff to review. --from takes create-rawasi
from a built checkout of rawasijs/rawasi instead of the registry.

Example:
  pnpm rawasi add accounts

rawasi ai:install [--agents <tools>] [--yes] | rawasi ai:update [--check]

What AI coding tools read in this project, each in its own format: the project's CLAUDE.md files
and the guidelines of the @rawasi packages installed, at their versions, with Claude Code skills
for the features the project has (add a module, a job, a feature; invoices, notifications).
In a terminal it asks which tools; --agents (or --yes: ${DEFAULT_AI_AGENTS.join(',')}) says so.
The choice is kept in package.json ("rawasi".ai). What the project wrote itself is never touched:
ours is a marked block in CLAUDE.md and AGENTS.md, and files that say they are ours.

  --agents   some of ${AI_AGENT_NAMES.join(',')}
             claude: CLAUDE.md and .claude/skills; agents: AGENTS.md in each part (Codex, Gemini
             CLI, Jules, Copilot's coding agent); cursor: .cursor/rules; copilot:
             .github/copilot-instructions.md and .github/instructions

ai:update writes it again for the tools chosen, after upgrading the @rawasi packages or editing a
CLAUDE.md; --check changes nothing and fails while something is out of date (CI).

rawasi mcp

An MCP server on stdio for the AI coding tools working on this project, read only: the project's
features and package versions, the API's routes (apps/api/openapi.json), the database's models and
read-only queries on the development database (which refuses writes itself), the permission keys,
the error codes, and the @rawasi packages' docs at the installed versions. ai:install registers it
for the tools chosen (.mcp.json, .cursor/mcp.json, .vscode/mcp.json).

rawasi vendor [--from <platform checkout>] | rawasi vendor --off

Puts the @rawasi packages this project uses (and those they need) in vendor/ and points
pnpm.overrides at them: installs and CI then need no registry token. --from packs them from a
built checkout of rawasijs/rawasi; without it they come from the registry. --off goes back.

rawasi doctor

Checks what the project needs to run, in the order to fix it: Node and pnpm, the packages,
apps/api/.env and its secrets, the database (answering, its migrations applied), the Prisma
client and the apps' ports. Each problem comes with the command or edit that fixes it; the exit
code is 1 while one remains.

rawasi db start | stop | status

The project's own PostgreSQL, for development (create-rawasi --db embedded): no Docker, nothing
installed on the computer. Its binaries come with the embedded-postgres package, its data stays in
.data/postgres, and its port, user, password and database are DATABASE_URL in apps/api/.env.
start runs it in the background (creating it the first time) and returns once it takes
connections, on 127.0.0.1 only; it runs until stop or a restart of the computer. pnpm dev starts
it first.

rawasi db use <mysql|mariadb> [--db docker|local] [--database-url <address>] [--from <checkout>] [--yes]

Moves this project to another database, from PostgreSQL to MySQL or MariaDB or between those two:
its schema converted (its own models too), its migrations made one again in that database's SQL,
and Docker, CI, production, the scripts and apps/api/.env changed for it, the project's own changes
kept as rawasi add keeps them. Commit first. It lists what was written by hand for PostgreSQL. No
data is moved. After it: pnpm db:setup, pnpm verify, and git diff to review.

  --db            where it runs while you develop: docker or local (default: docker, or local for a
                  project whose database is)
  --database-url  the address of a server of your own (--db local): mysql://user:password@host/app`;

/** This package's version (beside the running dist/cli.js). */
function ownVersion(): string {
  try {
    const file = join(dirname(realpathSync(process.argv[1]!)), '..', 'package.json');
    return (JSON.parse(readFileSync(file, 'utf8')) as { version?: string }).version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      fields: { type: 'string' },
      singular: { type: 'string' },
      'label-ar': { type: 'string' },
      'labels-ar': { type: 'string' },
      module: { type: 'string' },
      data: { type: 'string' },
      cron: { type: 'string' },
      from: { type: 'string' },
      db: { type: 'string' },
      'database-url': { type: 'string' },
      off: { type: 'boolean' },
      agents: { type: 'string' },
      check: { type: 'boolean' },
      yes: { type: 'boolean', short: 'y' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, resource] = positionals;
  // No command in a terminal: a menu and questions instead of options to remember.
  if (!command && !values.help && process.stdin.isTTY && process.stdout.isTTY)
    return menu(process.cwd());
  const moves = command === 'db' && resource === 'use';
  if ((command === 'add' || moves) && !values.help) {
    try {
      const root = monorepoRoot(process.cwd());
      const { from, yes } = values;
      const { command: cmd, args } = moves
        ? useCommand(root, positionals[2], {
            ...{ from, yes, db: values.db },
            databaseUrl: values['database-url'],
          })
        : addCommand(root, positionals.slice(1), { from, yes });
      const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
      return r.status ?? 1;
    } catch (e) {
      process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
      return 1;
    }
  }
  if (command === 'mcp' && !values.help) {
    // stdout is the protocol's: nothing else may be written there.
    await serveDevMcp(monorepoRoot(process.cwd()), ownVersion());
    return new Promise<number>(() => undefined);
  }
  if ((command === 'ai:install' || command === 'ai:update') && !values.help) {
    try {
      const root = monorepoRoot(process.cwd());
      let agents: AiAgent[] | undefined = values.agents ? parseAgents(values.agents) : undefined;
      if (command === 'ai:install' && !agents) {
        if (values.yes || !process.stdin.isTTY) agents = [...DEFAULT_AI_AGENTS];
        else {
          const chosen = await p.multiselect({
            message: 'Which AI tools do you use here?',
            options: AI_AGENT_NAMES.map((a) => ({ value: a, label: a, hint: AI_AGENTS[a] })),
            initialValues: savedAgents(root) ?? [...DEFAULT_AI_AGENTS],
            required: true,
          });
          if (p.isCancel(chosen)) return 0;
          agents = chosen;
        }
      }
      const r = aiInstall({ root, agents, check: values.check });
      const lines = [
        `For: ${r.agents.join(', ')}; ${r.packages.length} @rawasi packages`,
        ...r.changed.map((f) => `  ${values.check ? 'out of date' : 'wrote'} ${f}`),
        ...r.skipped.map((f) => `  left alone (no longer ours) ${f}`),
        r.changed.length ? '' : 'Up to date',
      ];
      process.stdout.write(`${lines.join('\n')}\n`);
      return values.check && r.changed.length ? 1 : 0;
    } catch (e) {
      process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
      return 1;
    }
  }
  if (command === 'doctor') {
    const root = monorepoRoot(process.cwd());
    const win = process.platform === 'win32';
    const checks = await checkProject(root, {
      nodeVersion: process.versions.node,
      has: (cmd) => spawnSync(cmd, ['--version'], { stdio: 'ignore', shell: win }).status === 0,
      reachable: (host, port) =>
        new Promise((done) => {
          const socket = connect({ host, port });
          const end = (ok: boolean) => {
            socket.destroy();
            done(ok);
          };
          socket.setTimeout(1000, () => end(false));
          socket.once('connect', () => end(true));
          socket.once('error', () => end(false));
        }),
      migrationsApplied: (api) => {
        const r = spawnSync('pnpm', ['exec', 'prisma', 'migrate', 'status'], {
          cwd: api,
          encoding: 'utf8',
          shell: win,
        });
        const out = `${r.stdout}${r.stderr}`;
        if (/up to date/i.test(out)) return true;
        if (/not yet been applied|No migration found in prisma/i.test(out)) return false;
        return undefined;
      },
      query: (api, url, sql) => prismaReadOnly(api)(url, sql),
    });
    process.stdout.write(`${formatChecks(checks)}\n`);
    return checks.some((c) => c.status === 'fail') ? 1 : 0;
  }
  if (command === 'db') {
    const root = monorepoRoot(process.cwd());
    try {
      if (resource === 'start') {
        const s = await dbStart(root);
        process.stdout.write(
          s.started
            ? `PostgreSQL is running on 127.0.0.1:${s.port}${s.created ? ` (created in ${DATA_DIR})` : ''}: pnpm db:stop stops it\n`
            : `PostgreSQL was running already, on 127.0.0.1:${s.port}\n`,
        );
        return 0;
      }
      if (resource === 'stop') {
        process.stdout.write(
          (await dbStop(root)) ? 'PostgreSQL stopped\n' : 'PostgreSQL was not running\n',
        );
        return 0;
      }
      if (resource === 'status') {
        const s = await dbStatus(root);
        process.stdout.write(
          !s.created
            ? `Not created yet: pnpm db:setup (or rawasi db start) creates it in ${DATA_DIR}\n`
            : s.running
              ? `Running on 127.0.0.1:${s.port}\n`
              : 'Stopped: pnpm db:start\n',
        );
        return 0;
      }
      process.stdout.write(`${HELP}\n`);
      return 1;
    } catch (e) {
      process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
      return 1;
    }
  }
  if (command === 'vendor') {
    try {
      if (values.off) {
        vendorOff(process.cwd());
        process.stdout.write('Back to the registry. Next: pnpm install\n');
      } else {
        const files = vendor({ root: process.cwd(), from: values.from });
        process.stdout.write(
          [...files.map((f) => `  vendor/${f}`), '', 'Next: pnpm install', ''].join('\n'),
        );
      }
      return 0;
    } catch (e) {
      process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
      return 1;
    }
  }
  if (command === 'make:page' && resource && !values.help) {
    try {
      const made = await makePage({
        root: monorepoRoot(process.cwd()),
        resource,
        singular: values.singular,
        labelAr: values['label-ar'],
        labelsAr: values['labels-ar'],
      });
      process.stdout.write(
        [
          ...made.written.map((f) => `  ${f}`),
          '',
          made.skipped.length
            ? `Left out (objects or lists, not shown on a page): ${made.skipped.join(', ')}`
            : null,
          made.untranslated.length
            ? `Still in English (packages/strings/src/ar.ts): ${made.untranslated.join(', ')}`
            : null,
          'Next:',
          "  pnpm verify                 # the page's tests run with the rest",
          '',
        ]
          .filter((l) => l !== null)
          .join('\n'),
      );
      return 0;
    } catch (e) {
      process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
      return 1;
    }
  }
  const known =
    command === 'make:module' ||
    command === 'make:factory' ||
    command === 'remove:module' ||
    (command === 'make:job' && values.module);
  if (values.help || !known || !resource) {
    process.stdout.write(`${HELP}\n`);
    return values.help ? 0 : 1;
  }
  // The API's folder, from it or from anywhere in the project.
  const api = apiRoot(process.cwd()) ?? process.cwd();
  try {
    if (command === 'remove:module') {
      const done = await removeModule({
        root: api,
        resource,
        singular: values.singular,
        now: new Date(),
      });
      process.stdout.write(
        [
          ...done.removed.map((f) => `  removed  ${f}`),
          ...done.changed.map((f) => `  changed  ${f}`),
          '',
          `${done.dropMigration} drops the table and its data when it runs. Read it, then:`,
          '  pnpm db:migrate',
          '  pnpm verify',
          '',
        ].join('\n'),
      );
      return 0;
    }
    if (command === 'make:factory') {
      const made = await makeFactory({ root: api, table: resource });
      process.stdout.write(
        [...made.written.map((f) => `  ${f}`), '', ...factoryNotes(made), 'Next:']
          .concat('  pnpm db:demo                # adds some where there are none', '')
          .join('\n'),
      );
      return 0;
    }
    if (command === 'make:job') {
      const written = await makeJob({
        root: api,
        name: resource,
        module: values.module!,
        data: values.data,
        cron: values.cron,
      });
      process.stdout.write(
        [
          ...written.map((f) => `  ${f}`),
          '',
          'Next: write the work in the handler, then enqueue it:',
          '  @Inject(JOB_QUEUE) private readonly jobs: JobQueue',
          `  await this.jobs.enqueue(${resource.replace(/-/g, '_').toUpperCase()}, { … })`,
          '',
        ].join('\n'),
      );
      return 0;
    }
    const written = await makeModule({
      root: api,
      resource,
      fields: values.fields,
      singular: values.singular,
      labelAr: values['label-ar'],
      labelsAr: values['labels-ar'],
      now: new Date(),
    });
    // In a monorepo (the starter's apps/api), the web and phone apps type their calls from the
    // API's document: the new routes reach them through the root's api:types.
    const monorepo = existsSync(join(api, '../../pnpm-workspace.yaml'));
    const screens =
      monorepo &&
      (existsSync(join(api, '../web/src/app/router.tsx')) ||
        existsSync(join(api, '../mobile/src/app/_layout.tsx')));
    process.stdout.write(
      [
        ...written.map((f) => `  ${f}`),
        '',
        'Next:',
        '  pnpm db:migrate             # applies the new migration and regenerates the client',
        written.some((f) => f.startsWith('prisma/demo/'))
          ? '  pnpm db:demo                # if you like: made-up rows in it, in Arabic'
          : null,
        monorepo
          ? '  pnpm -w api:types           # openapi.json and the types the web and phone apps use'
          : null,
        screens ? `  pnpm -w rawasi make:page ${resource}   # its screens in the apps` : null,
        '  pnpm verify                 # the new service spec and e2e spec run with the rest',
        values['label-ar'] ? null : '  (add the Arabic label in src/common/permissions.ts)',
        '',
      ]
        .filter((l) => l !== null)
        .join('\n'),
    );
    return 0;
  } catch (e) {
    if (e instanceof MakeError || e instanceof Error) {
      process.stderr.write(`${e.message}\n`);
      return 1;
    }
    throw e;
  }
}

void main().then((code) => {
  process.exitCode = code;
});

/** The monorepo around `dir`: the nearest folder above with apps/ and packages/ beside pnpm-workspace.yaml. */
function monorepoRoot(dir: string): string {
  for (let d = dir; ; d = dirname(d)) {
    if (existsSync(join(d, 'pnpm-workspace.yaml')) && existsSync(join(d, 'apps'))) return d;
    if (dirname(d) === d) return dir;
  }
}
