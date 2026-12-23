// `rawasi` with no command, in a terminal: a menu, and each generator's questions one at a time,
// so nobody has to remember an option. Each answer builds the same input the options take, and
// the same functions do the work.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import * as p from '@clack/prompts';
import {
  apiModules,
  apiRoot,
  enumValues,
  FIELD_TYPE_HINTS,
  fieldNameProblem,
  fieldsText,
  labelsText,
  type FieldAnswer,
} from './ask';
import { FIELD_TYPES, type FieldTypeName } from './fields';
import {
  factoryNotes,
  makeFactory,
  makeJob,
  makeModule,
  makePage,
  removeModule,
  tableProblem,
} from './index';

/** The answer, or the end on Ctrl+C. */
function answer<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) {
    p.cancel('Nothing was changed.');
    process.exit(0);
  }
  return value as Exclude<T, symbol>;
}

const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** Runs a command in `cwd`, its output shown as it comes; whether it passed. */
function run(cmd: string, args: string[], cwd: string): boolean {
  return (
    spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' }).status ===
    0
  );
}

function listWritten(files: readonly string[]) {
  p.log.message(files.map((f) => `  ${f}`).join('\n'));
}

async function askFields(labels: Record<string, string>): Promise<FieldAnswer[]> {
  const fields: FieldAnswer[] = [];
  for (;;) {
    const name = answer(
      await p.text({
        message: fields.length
          ? `Field ${fields.length + 1} (leave empty to finish)`
          : 'First field: its name (camelCase)',
        placeholder: fields.length ? '' : 'number',
        validate: (v) => {
          const n = v?.trim() ?? '';
          if (!n) return fields.length ? undefined : 'A module needs at least one field';
          return fieldNameProblem(
            n,
            fields.map((f) => f.name),
          );
        },
      }),
    ).trim();
    if (!name) return fields;
    const type = answer(
      await p.select<FieldTypeName>({
        message: `${name}: its type`,
        options: FIELD_TYPES.map((t) => ({ value: t, label: t, hint: FIELD_TYPE_HINTS[t] })),
        initialValue: name.endsWith('Id') ? 'ref' : 'string',
      }),
    );
    const field: FieldAnswer = { name, type, optional: false };
    if (type === 'ref') {
      field.ref = answer(
        await p.text({
          message: `${name} points at which module? (plural, kebab-case)`,
          placeholder: `${name.replace(/Id$/, '')}s`,
          validate: (v) => (KEBAB.test(v?.trim() ?? '') ? undefined : 'customers, invoice-items'),
        }),
      ).trim();
    }
    if (type === 'enum') {
      field.values = enumValues(
        answer(
          await p.text({
            message: `${name}: its values (separated by commas)`,
            placeholder: 'draft, sent, paid',
            validate: (v) => {
              const values = enumValues(v ?? '');
              if (values.length < 2) return 'Two or more';
              if (!values.every((x) => /^[a-z][a-z0-9_]*$/.test(x)))
                return 'Lowercase snake_case: on_hold';
              return new Set(values).size === values.length ? undefined : 'A value twice';
            },
          }),
        ),
      );
    }
    labels[name] = answer(
      await p.text({
        message: `${name}: its label in Arabic (on the screens)`,
        placeholder: 'leave empty to write it later',
        validate: (v) => (v?.includes(',') ? 'Without a comma' : undefined),
      }),
    ).trim();
    field.optional = answer(
      await p.confirm({ message: `${name}: may it be left empty?`, initialValue: false }),
    );
    try {
      fieldsText([...fields, field]);
      fields.push(field);
    } catch (e) {
      p.log.error(e instanceof Error ? e.message : String(e));
    }
  }
}

async function moduleFlow(api: string) {
  const resource = answer(
    await p.text({
      message: 'The module: its name, plural and kebab-case',
      placeholder: 'invoices',
      validate: (v) => {
        const r = v?.trim() ?? '';
        if (!KEBAB.test(r)) return 'invoices, invoice-items';
        if (apiModules(api).includes(r)) return `${r} exists already`;
        return undefined;
      },
    }),
  ).trim();
  const labelAr = answer(
    await p.text({
      message: 'Its name in Arabic (the role editor and the menu)',
      placeholder: 'الفواتير',
    }),
  ).trim();
  const labels: Record<string, string> = {};
  const fields = await askFields(labels);
  const text = fieldsText(fields);
  p.note(
    `pnpm rawasi make:module ${resource} --fields "${text}"${labelAr ? ` --label-ar "${labelAr}"` : ''}`,
    'The same, as a command',
  );
  if (!answer(await p.confirm({ message: 'Write it?' }))) return;

  const written = await makeModule({
    root: api,
    resource,
    fields: text,
    labelAr: labelAr || undefined,
    labelsAr: labelsText(labels),
    now: new Date(),
  });
  listWritten(written);
  p.log.success(`${resource}: the module is written`);

  const root = dirname(dirname(api));
  const monorepo =
    existsSync(join(root, 'pnpm-workspace.yaml')) && api.endsWith(join('apps', 'api'));
  const screens =
    monorepo &&
    (existsSync(join(root, 'apps/web/src/app/router.tsx')) ||
      existsSync(join(root, 'apps/mobile/src/app/_layout.tsx')));
  const next = screens
    ? 'Apply its migration, update the apps’ types and write its screens now?'
    : 'Apply its migration now?';
  if (!answer(await p.confirm({ message: next }))) {
    p.note(
      [
        'pnpm db:migrate',
        written.some((f) => f.startsWith('prisma/demo/')) ? 'pnpm db:demo' : null,
        monorepo ? 'pnpm -w api:types' : null,
        screens ? `pnpm -w rawasi make:page ${resource}` : null,
      ]
        .filter(Boolean)
        .join('\n'),
      'Later',
    );
    return;
  }
  if (!run('pnpm', ['db:migrate'], api)) return void p.log.error('The migration failed (above)');
  if (monorepo && !run('pnpm', ['-w', 'api:types'], api))
    return void p.log.error('pnpm api:types failed (above)');
  if (screens) {
    const made = await makePage({
      root,
      resource,
      labelAr: labelAr || undefined,
      labelsAr: labelsText(labels),
    });
    listWritten(made.written);
    if (made.untranslated.length)
      p.log.warn(`Still in English in packages/strings/src/ar.ts: ${made.untranslated.join(', ')}`);
  }
  p.log.success(`${resource} is ready: its rules go in its service; pnpm verify checks it all`);
  if (written.some((f) => f.startsWith('prisma/demo/')))
    p.log.info('pnpm db:demo puts made-up rows in it, in Arabic, to see its screens filled');
}

async function pageFlow(api: string) {
  const root = dirname(dirname(api));
  const resource = answer(
    await p.text({
      message: 'Screens for which module?',
      placeholder: 'invoices',
      validate: (v) => (KEBAB.test(v?.trim() ?? '') ? undefined : 'invoices, invoice-items'),
    }),
  ).trim();
  const made = await makePage({ root, resource });
  listWritten(made.written);
  if (made.untranslated.length)
    p.log.warn(`Still in English in packages/strings/src/ar.ts: ${made.untranslated.join(', ')}`);
}

async function jobFlow(api: string) {
  const modules = apiModules(api);
  if (modules.length === 0) return void p.log.error('No module in src/modules yet');
  const module = answer(
    await p.select({
      message: 'In which module?',
      options: modules.map((m) => ({ value: m, label: m })),
    }),
  );
  const name = answer(
    await p.text({
      message: 'The job: a verb first, kebab-case',
      placeholder: 'send-receipt',
      validate: (v) => (KEBAB.test(v?.trim() ?? '') ? undefined : 'send-receipt, release-deposits'),
    }),
  ).trim();
  const when = answer(
    await p.select({
      message: 'When does it run?',
      options: [
        {
          value: 'enqueued',
          label: 'When the code enqueues it',
          hint: 'after a booking, a payment…',
        },
        { value: 'cron', label: 'On a schedule', hint: 'every hour, every night (Asia/Riyadh)' },
      ],
    }),
  );
  const cron =
    when === 'cron'
      ? answer(
          await p.text({
            message: 'Its schedule (cron: minute hour day month weekday)',
            placeholder: '0 2 * * *',
            defaultValue: '0 2 * * *',
          }),
        ).trim() || '0 2 * * *'
      : undefined;
  const written = await makeJob({ root: api, name, module, cron });
  listWritten(written);
  p.log.success(`${name}: write its work in the handler`);
}

async function factoryFlow(api: string) {
  const table = answer(
    await p.text({
      message: 'Made-up records for which table?',
      placeholder: 'lease_items',
      validate: (v) => tableProblem(api, v?.trim() ?? ''),
    }),
  ).trim();
  const made = await makeFactory({ root: api, table });
  listWritten(made.written);
  for (const note of factoryNotes(made)) p.log.warn(note);
  p.log.success('pnpm db:demo adds some, and your tests make theirs with it');
}

async function removeFlow(api: string) {
  const modules = apiModules(api);
  const resource = answer(
    await p.select({
      message: 'Take out which module? (its table and data are dropped by the migration)',
      options: modules.map((m) => ({ value: m, label: m })),
    }),
  );
  if (!answer(await p.confirm({ message: `Remove ${resource}?`, initialValue: false }))) return;
  const done = await removeModule({ root: api, resource, now: new Date() });
  listWritten([
    ...done.removed.map((f) => `removed  ${f}`),
    ...done.changed.map((f) => `changed  ${f}`),
  ]);
  p.log.warn(`${done.dropMigration} drops the table when it runs: read it, then pnpm db:migrate`);
}

/** The menu: what to make, then its questions. Returns the exit code. */
export async function menu(cwd: string): Promise<number> {
  const api = apiRoot(cwd);
  if (!api) {
    p.log.error('Run rawasi inside a project made by create-rawasi');
    return 1;
  }
  p.intro(`rawasi · ${relative(cwd, api) || '.'}`);
  const choice = answer(
    await p.select({
      message: 'What do you want to make?',
      options: [
        {
          value: 'module',
          label: 'A module',
          hint: 'a table and its API: model, routes, permissions, tests',
        },
        {
          value: 'page',
          label: 'Screens for a module',
          hint: 'its list and form on the web and the phone',
        },
        { value: 'job', label: 'A background job', hint: 'work after a request, or on a schedule' },
        {
          value: 'factory',
          label: 'Made-up records for a table',
          hint: 'one you have already: for pnpm db:demo and your tests',
        },
        { value: 'remove', label: 'Take a module out', hint: 'with a migration that drops it' },
      ],
    }),
  );
  try {
    if (choice === 'module') await moduleFlow(api);
    if (choice === 'page') await pageFlow(api);
    if (choice === 'job') await jobFlow(api);
    if (choice === 'factory') await factoryFlow(api);
    if (choice === 'remove') await removeFlow(api);
  } catch (e) {
    p.log.error(e instanceof Error ? e.message : String(e));
    return 1;
  }
  p.outro('Done');
  return 0;
}
