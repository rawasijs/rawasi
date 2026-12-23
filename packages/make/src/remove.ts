import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { DEMO_INDEX, demoPath } from './demo';
import { schemaEngine, type SqlEngine } from './engine';
import { names, type Names } from './names';
import { nextMigrationStamp, nextSecond, prismaFormat } from './project';
import { parseEnums, parseModels, type Model } from './schema';
import { MakeError, requireAccounts, writeAll } from './write';

export interface RemoveModuleOptions {
  /** The project's folder (the one with package.json). */
  root: string;
  /** The module's resource, as it was made: `invoices`, `invoice-items`. */
  resource: string;
  singular?: string;
  /** For the migrations' folder names. */
  now: Date;
}

export interface Removed {
  /** Files written: the project's own files edited, and the new migrations. */
  changed: string[];
  /** Files and folders deleted. */
  removed: string[];
  /** The migration that drops the table (and its data) when it runs. */
  dropMigration: string;
}

const SCHEDULES = 'src/jobs/schedules.ts';
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Takes a module `make:module` wrote back out: its folder, e2e spec and made-up data, its
 * registration, its permissions, its schedules, its model (with its enums and the reverse lists on
 * other models), and adds two migrations: one drops its table, one takes its keys off every role.
 * Committed migrations are never edited. Refuses, leaving everything as it was, while another model
 * points at it or other code still uses it.
 */
export async function removeModule(o: RemoveModuleOptions): Promise<Removed> {
  const n = names(o.resource, o.singular);
  const read = (file: string) => readFileSync(join(o.root, file), 'utf8');
  requireAccounts(o.root);
  for (const f of ['prisma/schema.prisma', 'src/app.module.ts', 'src/common/permissions.ts'])
    if (!existsSync(join(o.root, f)))
      throw new MakeError(`${f} not found: run this in a project made by create-rawasi`);
  const dir = join(o.root, 'src/modules', n.kebab);
  if (!existsSync(dir)) throw new MakeError(`src/modules/${n.kebab} not found`);

  const schema = read('prisma/schema.prisma');
  const models = parseModels(schema);
  const model = models.find((m) => m.table === n.table);
  if (!model) throw new MakeError(`prisma/schema.prisma has no model for the ${n.table} table`);
  const pointing = models.flatMap((m) =>
    m === model
      ? []
      : m.fields.filter((f) => f.type === model.name && !f.list).map((f) => `${m.name}.${f.name}`),
  );
  if (pointing.length)
    throw new MakeError(
      `${pointing.join(', ')} ${pointing.length === 1 ? 'points' : 'point'} at ${model.name}: remove ${pointing.length === 1 ? 'it' : 'them'} first`,
    );
  const users = usersOf(o.root, dir, n);
  if (users.length)
    throw new MakeError(
      `Still used by ${users.join(', ')}: change ${users.length === 1 ? 'it' : 'them'} first`,
    );

  const out: Record<string, string> = {};
  out['prisma/schema.prisma'] = withoutModel(schema, models, model);
  out['src/app.module.ts'] = withoutRegistration(read('src/app.module.ts'), n);
  out['src/common/permissions.ts'] = withoutPermissions(read('src/common/permissions.ts'), n);
  if (existsSync(join(o.root, SCHEDULES))) {
    const schedules = read(SCHEDULES);
    const edited = withoutSchedules(schedules, n);
    if (edited !== schedules) out[SCHEDULES] = edited;
  }
  if (existsSync(join(o.root, DEMO_INDEX))) {
    const index = read(DEMO_INDEX);
    const edited = withoutDemo(index, n);
    if (edited !== index) out[DEMO_INDEX] = edited;
  }
  const engine = schemaEngine(schema);
  // MySQL keeps an enum's values on its column: they go with the table.
  const enums = engine === 'mysql' ? [] : ownEnums(schema, models, model);
  const drop = nextMigrationStamp(o.root, o.now);
  const dropMigration = `prisma/migrations/${drop}_drop_${n.table}/migration.sql`;
  out[dropMigration] = [
    `-- The ${n.kebab} module was removed (rawasi remove:module): its table, and its data, go.`,
    `DROP TABLE ${engine === 'mysql' ? `\`${n.table}\`` : `"${n.table}"`};`,
    ...enums.map((e) => `DROP TYPE "${e}";`),
    '',
  ].join('\n');
  // The app's roles, and each organization's own (in a project with organizations).
  const roles = models
    .filter((m) => ['roles', 'organization_roles'].includes(m.table))
    .flatMap((m) => {
      const keys = m.fields.find((f) => f.name === 'permissions');
      return keys?.list || keys?.type === 'Json'
        ? [withoutKeys(engine, m.table, n.kebab, keys.list)]
        : [];
    });
  if (roles.length)
    out[`prisma/migrations/${nextSecond(drop)}_roles_without_${n.table}/migration.sql`] = [
      `-- The ${n.kebab} permissions went with the module: no role keeps them.`,
      // MySQL cuts a joined text at 1024 characters unless told otherwise.
      ...(engine === 'mysql' ? ['SET SESSION group_concat_max_len = 1000000;'] : []),
      ...roles.flat(),
      '',
    ].join('\n');

  const removed = [`src/modules/${n.kebab}`];
  for (const file of [`test/e2e/${n.kebab}.e2e-spec.ts`, demoPath(n)])
    if (existsSync(join(o.root, file))) removed.push(file);

  // Every edit is ready before anything changes on disk.
  await writeAll(o.root, out);
  for (const p of removed) rmSync(join(o.root, p), { recursive: true, force: true });
  prismaFormat(o.root);
  return { changed: Object.keys(out), removed, dropMigration };
}

/**
 * The statement that takes a module's keys (`units:view`, …) off every role of a table, the others
 * kept in their order. `list`: a project from before the permissions were JSON (a `text[]`).
 */
function withoutKeys(engine: SqlEngine, table: string, resource: string, list: boolean): string[] {
  if (engine === 'mysql')
    return [
      `UPDATE \`${table}\``,
      'SET `permissions` = (',
      "  SELECT CONCAT('[', COALESCE(GROUP_CONCAT(JSON_QUOTE(k.p) ORDER BY k.i SEPARATOR ', '), ''), ']')",
      `  FROM JSON_TABLE(\`${table}\`.\`permissions\`, '$[*]' COLUMNS (i FOR ORDINALITY, p VARCHAR(255) PATH '$')) k`,
      `  WHERE SUBSTRING_INDEX(k.p, ':', 1) <> '${resource}'`,
      ')',
      `WHERE JSON_SEARCH(\`permissions\`, 'one', '${resource}:%') IS NOT NULL;`,
    ];
  const each = list ? 'unnest("permissions")' : 'jsonb_array_elements_text("permissions")';
  return [
    `UPDATE "${table}"`,
    ...(list
      ? ['SET "permissions" = ARRAY(', `  SELECT p FROM ${each} WITH ORDINALITY AS t(p, i)`]
      : [
          'SET "permissions" = (',
          "  SELECT coalesce(jsonb_agg(p ORDER BY i), '[]')",
          `  FROM ${each} WITH ORDINALITY AS t(p, i)`,
        ]),
    `  WHERE split_part(p, ':', 1) <> '${resource}'`,
    ...(list ? ['  ORDER BY i'] : []),
    ')',
    `WHERE EXISTS (SELECT 1 FROM ${each} AS p WHERE split_part(p, ':', 1) = '${resource}');`,
  ];
}

/** The schema without the model (and its doc comment), its own enums, and the reverse lists other models keep of it. */
function withoutModel(schema: string, models: Model[], model: Model): string {
  let out = cut(schema, model.text);
  for (const e of ownEnums(schema, models, model)) {
    const block = new RegExp(`^enum ${e} \\{\\n[\\s\\S]*?\\n\\}`, 'm').exec(out)?.[0];
    if (block) out = cut(out, block);
  }
  for (const m of models) {
    if (m === model) continue;
    const backs = m.fields.filter((f) => f.type === model.name && f.list);
    if (!backs.length) continue;
    let text = m.text;
    for (const f of backs)
      text = text.replace(new RegExp(`\\n {2}${f.name}\\s+${model.name}\\[\\][^\\n]*`), '');
    out = out.replace(m.text, text);
  }
  return out.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/** The enums only this model uses. */
function ownEnums(schema: string, models: Model[], model: Model): string[] {
  const all = parseEnums(schema);
  return [...new Set(model.fields.filter((f) => all.has(f.type)).map((f) => f.type))].filter(
    (e) => !models.some((m) => m !== model && m.fields.some((f) => f.type === e)),
  );
}

/** `text` taken out of `content`, with the `///` comment lines right above it. */
function cut(content: string, text: string): string {
  const at = content.indexOf(text);
  if (at < 0) throw new MakeError('prisma/schema.prisma changed while reading it');
  let start = at;
  for (;;) {
    const lineStart = content.lastIndexOf('\n', start - 2) + 1;
    if (start === 0 || !content.slice(lineStart, start).trimStart().startsWith('///')) break;
    start = lineStart;
  }
  return content.slice(0, start) + content.slice(at + text.length);
}

function withoutRegistration(app: string, n: Names): string {
  const imp = new RegExp(
    `^import \\{ ${n.pascal}Module \\} from '\\./modules/${esc(n.kebab)}/${esc(n.kebab)}\\.module';\\n`,
    'm',
  );
  const listed = new RegExp(`^ *${n.pascal}Module,\\n`, 'm');
  if (!imp.test(app) || !listed.test(app))
    throw new MakeError(
      `src/app.module.ts does not register ${n.pascal}Module the way make:module does: take it out by hand`,
    );
  const out = app.replace(imp, '').replace(listed, '');
  if (out.includes(`./modules/${n.kebab}/`) || new RegExp(`\\b${n.pascal}Module\\b`).test(out))
    throw new MakeError(`src/app.module.ts still uses the ${n.kebab} module: take it out by hand`);
  return out;
}

function withoutPermissions(perms: string, n: Names): string {
  const catalog = new RegExp(`^ {2}\\{\\n {4}resource: '${esc(n.kebab)}',`, 'm');
  const keys = new RegExp(`^ {2}${n.camel}: \\{`, 'm');
  const out = cutObject(cutObject(perms, catalog, n), keys, n);
  if (out.includes(`'${n.kebab}:`))
    throw new MakeError(
      `src/common/permissions.ts still names ${n.kebab} keys: take them out by hand`,
    );
  return out;
}

/** Removes the `{ … },` object whose first line `start` matches, braces counted outside strings. */
function cutObject(content: string, start: RegExp, n: Names): string {
  const m = start.exec(content);
  if (!m)
    throw new MakeError(
      `src/common/permissions.ts has no ${n.kebab} entry the way make:module writes it: take it out by hand`,
    );
  let depth = 0;
  let quote: string | null = null;
  for (let i = content.indexOf('{', m.index); i < content.length; i++) {
    const c = content[i]!;
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
    } else if (c === "'" || c === '"' || c === '`') quote = c;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) {
      const end = /^,?[ \t]*\n/.exec(content.slice(i + 1));
      return content.slice(0, m.index) + content.slice(i + 1 + (end ? end[0].length : 0));
    }
  }
  throw new MakeError('src/common/permissions.ts: an unclosed { — fix the file first');
}

/** The schedules file without the module's jobs: their imports and their entries. */
function withoutSchedules(s: string, n: Names): string {
  const imports = new RegExp(
    `^import \\{([^}]*)\\} from '\\.\\./modules/${esc(n.kebab)}/[^']*';\\n`,
    'gm',
  );
  const jobs = [...s.matchAll(imports)].flatMap((m) =>
    m[1]!
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  );
  let out = s.replace(imports, '');
  for (const job of jobs)
    out = out
      .replace(new RegExp(`^ *\\{ job: ${job},[^\\n]*\\},?\\n`, 'gm'), '')
      .replace(new RegExp(`^ *\\{\\n\\s*job: ${job},[\\s\\S]*?\\n *\\},?\\n`, 'gm'), '');
  const left = jobs.filter((j) => new RegExp(`\\b${j}\\b`).test(out));
  if (left.length || out.includes(`../modules/${n.kebab}/`))
    throw new MakeError(`${SCHEDULES} still uses the ${n.kebab} module: take it out by hand`);
  return out;
}

/** `prisma/demo/index.ts` without the module's part: its import and its call. */
function withoutDemo(index: string, n: Names): string {
  const out = index
    .replace(
      new RegExp(`^import \\{ demo${n.pascal} \\} from '\\./modules/${n.kebab}';\\n`, 'm'),
      '',
    )
    .replace(new RegExp(`^ *await demo${n.pascal}\\(demo\\);\\n`, 'm'), '');
  if (new RegExp(`\\bdemo${n.pascal}\\b|\\./modules/${n.kebab}'`).test(out))
    throw new MakeError(`${DEMO_INDEX} still uses the ${n.kebab} module: take it out by hand`);
  return out;
}

const SKIP = new Set(['node_modules', 'dist', 'generated', 'coverage', '.git']);
const SPECIFIER =
  /(?:\bfrom\s+|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s+)['"](\.{1,2}\/[^'"]+)['"]/gm;

/**
 * Other files that still need the module: an import from its folder or of its made-up data's
 * factory (a test of another module's), its table through the Prisma client (`prisma.unit.create`,
 * `tx.unit…`) or in raw SQL (`FROM units`). The app module, the schedules, the module's own e2e spec
 * and made-up data and the list of them are handled by the removal, so they are not counted.
 */
function usersOf(root: string, dir: string, n: Names): string[] {
  const demo = join(root, demoPath(n));
  const handled = new Set([
    ...['src/app.module.ts', SCHEDULES, DEMO_INDEX, `test/e2e/${n.kebab}.e2e-spec.ts`].map((f) =>
      join(root, f),
    ),
    demo,
  ]);
  const client = new RegExp(`\\b(?:prisma|tx|db)\\.${n.modelCamel}\\.\\w`);
  // Raw SQL naming the table (a row lock, a report): the compiler cannot see those.
  const sql = new RegExp(`\\b(?:FROM|JOIN|INTO|UPDATE|TABLE)\\s+["\`]?${n.table}\\b`);
  const found: string[] = [];
  const walk = (folder: string) => {
    if (!existsSync(folder)) return;
    for (const e of readdirSync(folder, { withFileTypes: true })) {
      const p = join(folder, e.name);
      if (e.isDirectory()) {
        if (!SKIP.has(e.name) && p !== dir) walk(p);
      } else if (e.name.endsWith('.ts') && !handled.has(p)) {
        const text = readFileSync(p, 'utf8');
        const imports = [...text.matchAll(SPECIFIER)].some((m) => {
          const target = resolve(dirname(p), m[1]!);
          return target === dir || target.startsWith(dir + sep) || `${target}.ts` === demo;
        });
        if (imports || client.test(text) || sql.test(text)) found.push(relative(root, p));
      }
    }
  };
  for (const top of ['src', 'test', 'prisma']) walk(join(root, top));
  return found.sort();
}
