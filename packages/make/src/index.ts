import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { DEMO_INDEX, demoFile, demoPath, withDemo } from './demo';
import { schemaEngine } from './engine';
import { parseFields, type Field } from './fields';
import { names, type Names } from './names';
import { nextMigrationStamp, prismaFormat } from './project';
import * as r from './render';
import { parseLabels } from './labels';
import { fixtures, parseEnums, parseModels, type Model } from './schema';
import { relationName } from './types';
import { insertBefore, MakeError, requireAccounts, writeAll } from './write';

export { FIELD_TYPES, parseFields, type Field, type FieldType, type FieldTypeName } from './fields';
export {
  apiModules,
  apiRoot,
  enumValues,
  FIELD_TYPE_HINTS,
  fieldNameProblem,
  fieldsText,
  fieldToken,
  labelsText,
  type FieldAnswer,
} from './ask';
export { parseLabels } from './labels';
export { names, singularize, type Names } from './names';
export { insertBefore, MakeError } from './write';
export { addCommand, type AddCommandOptions, useCommand, type UseCommandOptions } from './add';
export {
  atLeast,
  checkProject,
  databaseMode,
  formatChecks,
  readEnvFile,
  type Check,
  type DatabaseMode,
  type DoctorProbes,
} from './doctor';
export {
  factoryNotes,
  makeFactory,
  tableProblem,
  type MadeFactory,
  type MakeFactoryOptions,
} from './factory';
export { makeJob, type MakeJobOptions } from './job';
export { vendor, vendorOff, workspaceMembers, type VendorOptions } from './vendor';
export {
  mysqlMigration,
  mysqlSchema,
  mysqlSearchColumn,
  mysqlSearchColumns,
  mysqlSearchSource,
  schemaEngine,
  STARTER_LENGTHS,
  type SearchKind,
  type SqlEngine,
} from './engine';
export { nextMigrationStamp } from './project';
export { removeModule, type RemoveModuleOptions, type Removed } from './remove';
export {
  DATA_DIR,
  dbStart,
  dbStatus,
  dbStop,
  parseDatabaseUrl,
  platformPackage,
  portTaken,
  readDatabase,
  type DatabaseStatus,
  type LocalDatabase,
  type Started,
} from './db';
export {
  describeResource,
  makePage,
  PAGE_MARKERS,
  refTargets,
  type MakePageOptions,
  type OpenApi,
  type PageField,
  type PageMade,
  type PageSpec,
} from './page';

/** The marker comments the starter carries where generated code is added. */
export const MARKERS = {
  imports: 'rawasi:imports',
  modules: 'rawasi:modules',
  catalog: 'rawasi:catalog',
  permissions: 'rawasi:permissions',
} as const;

export interface MakeModuleOptions {
  /** The project's folder (the one with package.json). */
  root: string;
  /** Plural, kebab-case: `invoices`, `invoice-items`. */
  resource: string;
  /** `"number:string amount:money dueDate:date?"` (default `name:string`). */
  fields?: string;
  singular?: string;
  /** The resource's name in Arabic for the role editor (default: the English one). */
  labelAr?: string;
  /**
   * Its fields in Arabic, as a file's headers: `"number=رقم الفاتورة, status.draft=مسودة"`
   * (`make:page` shows the same ones on the screens).
   */
  labelsAr?: string;
  /** For the migration's folder name. */
  now: Date;
}

/**
 * Writes a whole feature into a project started from `create-rawasi`: the Prisma model and
 * its migration, repository, service, controller, DTOs, module, a service spec, an e2e spec and its
 * made-up data; registers the module and its permissions. Refuses to overwrite anything. Returns
 * the files written or changed, relative to `root`.
 */
export async function makeModule(o: MakeModuleOptions): Promise<string[]> {
  const n = names(o.resource, o.singular);
  // An enum is named after its model and field: Unit + kind → UnitKind, UNIT_KIND_VALUES.
  const modelConstant = n.model.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
  // Names found in either language: by the starter's own helper, and the function its migrations
  // made. In a project started before them, a name is a text like the others.
  const sounds = existsSync(join(o.root, 'src/database/name-search.ts'));
  const fields = parseFields(o.fields).map(({ named, ...f }): Field => {
    if (f.type !== 'enum') return named && sounds ? { ...f, named } : f;
    return {
      ...f,
      enumName: n.model + f.name.charAt(0).toUpperCase() + f.name.slice(1),
      enumConst: `${modelConstant}_${f.column.toUpperCase()}_VALUES`,
    };
  });
  const path = (...p: string[]) => join(o.root, ...p);

  const files = {
    schema: path('prisma/schema.prisma'),
    appModule: path('src/app.module.ts'),
    permissions: path('src/common/permissions.ts'),
  };
  requireAccounts(o.root);
  for (const f of Object.values(files))
    if (!existsSync(f))
      throw new MakeError(
        `${relative(o.root, f)} not found: run this in a project made by create-rawasi`,
      );
  const dir = path('src/modules', n.kebab);
  if (existsSync(dir)) throw new MakeError(`src/modules/${n.kebab} already exists`);
  const schema = readFileSync(files.schema, 'utf8');
  if (
    new RegExp(`^model ${n.model} \\{`, 'm').test(schema) ||
    schema.includes(`@@map("${n.table}")`)
  )
    throw new MakeError(`prisma/schema.prisma already has ${n.model} (${n.table})`);
  for (const f of fields)
    if (f.enumName && new RegExp(`^(enum|model) ${f.enumName} \\{`, 'm').test(schema))
      throw new MakeError(`prisma/schema.prisma already has ${f.enumName}`);
  const models = parseModels(schema);
  // The model and its migration are written for the project's database.
  const engine = schemaEngine(schema);
  // A project with organizations keeps each module's records per organization.
  const scoped = models.some((m) => m.name === 'Organization' && m.table === 'organizations');
  // The activity log: each create, update and delete of the new module is recorded there.
  const audited = existsSync(join(o.root, 'src/modules/audit/audit.module.ts'));
  // The trash: what the new module deletes waits there 30 days, to be brought back.
  const trashed = existsSync(join(o.root, 'src/modules/trash/trash.module.ts'));
  // Webhooks: other systems may be told of what happens to the new module's records.
  const told = existsSync(join(o.root, 'src/modules/webhooks/webhooks.module.ts'));
  // CSV and Excel files: the new module's list goes out as one, and takes one in.
  const sheets = existsSync(join(o.root, 'src/modules/spreadsheets/spreadsheets.module.ts'));
  // Made-up data in Arabic (`pnpm db:demo`): the new module gets its own.
  const demo = existsSync(join(o.root, DEMO_INDEX));
  // The seed's countries, regions, governorates and cities: what its refs to them are given.
  const places = existsSync(join(o.root, 'prisma/demo/places.ts'));
  // Names sorted as people read them on either database: the starter's own helper, since it has one.
  const ordered = existsSync(join(o.root, 'src/database/engine.ts'));
  const labels = parseLabels(o.labelsAr);
  if (scoped)
    for (const f of fields)
      if (f.name === 'organizationId' || f.name === 'organization')
        throw new MakeError(
          `Field "${f.name}" is added for you: every record belongs to the organization the request acts in`,
        );
  const { refs, schema: withBackRelations } = resolveRefs(schema, n, fields, scoped);
  const enumValues = parseEnums(schema);
  // In a project with organizations, the tests' records belong to the test organization, and the
  // people they name are its own (the harness's admin): only the records this module needs are made.
  const setup: r.E2eSetup = fixtures(
    models,
    refs.filter((ref) => !ref.self).map((ref) => ref.model),
    enumValues,
    scoped ? { Organization: 'reset.organization', User: 'reset.users.admin' } : {},
  );
  // And one ref is tried with a record of the other organization, which it must refuse.
  const crossing = scoped ? refs.find((ref) => !ref.self && ref.scope !== 'none') : undefined;
  if (crossing) {
    const theirs = fixtures(
      models,
      [crossing.model],
      enumValues,
      { Organization: 'reset.other', User: 'reset.users.other' },
      'Elsewhere',
    );
    setup.elsewhere = { ref: crossing, lines: theirs.lines, variable: theirs.variables[0]! };
  }
  const permissions = readFileSync(files.permissions, 'utf8');
  if (permissions.includes(`'${n.kebab}:view'`))
    throw new MakeError(`common/permissions.ts already lists ${n.kebab}`);

  // Every edit is prepared before anything is written: one bad marker leaves the project untouched.
  const appModule = insertBefore(
    insertBefore(
      readFileSync(files.appModule, 'utf8'),
      MARKERS.imports,
      `import { ${n.pascal}Module } from './modules/${n.kebab}/${n.kebab}.module';\n`,
      'src/app.module.ts',
    ),
    MARKERS.modules,
    `    ${n.pascal}Module,\n`,
    'src/app.module.ts',
  );
  const perms = insertBefore(
    insertBefore(
      permissions,
      MARKERS.catalog,
      r.catalogEntry(n, o.labelAr ?? n.title, scoped),
      'src/common/permissions.ts',
    ),
    MARKERS.permissions,
    r.permissionsEntry(n),
    'src/common/permissions.ts',
  );

  const enums = `../../../src/modules/${n.kebab}/${n.kebab}.enums`;
  const made = demoFile(
    { names: n, columns: fields, refs, scoped, dated: true, unique: false, enums },
    { places },
  );

  const sf = r.singularFile(n);
  const out: Record<string, string> = {
    [`src/modules/${n.kebab}/${n.kebab}.module.ts`]: r.nestModule(n, sheets),
    ...(fields.some((f) => f.type === 'enum')
      ? { [`src/modules/${n.kebab}/${n.kebab}.enums.ts`]: r.enumsFile(n, fields) }
      : {}),
    [`src/modules/${n.kebab}/${n.kebab}.controller.ts`]: r.controller(n, fields, scoped, sheets),
    [`src/modules/${n.kebab}/${n.kebab}.service.ts`]: r.service(
      n,
      fields,
      refs,
      scoped,
      audited,
      sheets,
      trashed,
      told,
    ),
    [`src/modules/${n.kebab}/${n.kebab}.repository.ts`]: r.repository(
      n,
      fields,
      refs,
      scoped,
      sheets,
      ordered,
    ),
    [`src/modules/${n.kebab}/interfaces/${n.kebab}.repository.interface.ts`]: r.repositoryInterface(
      n,
      fields,
      refs,
      scoped,
      sheets,
    ),
    [`src/modules/${n.kebab}/interfaces/${n.kebab}.service.interface.ts`]: r.serviceInterface(
      n,
      fields,
      scoped,
      sheets,
    ),
    ...(sheets
      ? {
          [`src/modules/${n.kebab}/${n.kebab}.sheet.ts`]: r.sheetFile(n, fields, refs, labels),
        }
      : {}),
    [`src/modules/${n.kebab}/dto/create-${sf}.dto.ts`]: r.createDto(n, fields),
    [`src/modules/${n.kebab}/dto/update-${sf}.dto.ts`]: r.updateDto(n),
    [`src/modules/${n.kebab}/dto/filter-${sf}.dto.ts`]: r.filterDto(n, fields, sheets),
    [`src/modules/${n.kebab}/dto/${sf}-response.dto.ts`]: r.responseDto(n, fields),
    [`src/modules/${n.kebab}/tests/${n.kebab}.service.spec.ts`]: r.serviceSpec(
      n,
      fields,
      refs,
      scoped,
      audited,
      sheets,
      trashed,
      told,
    ),
    [`test/e2e/${n.kebab}.e2e-spec.ts`]: r.e2eSpec(n, fields, refs, setup, scoped, sheets),
    ...(demo ? { [demoPath(n)]: made.file } : {}),
    [`prisma/migrations/${nextMigrationStamp(o.root, o.now)}_${n.table}/migration.sql`]:
      r.migrationSql(n, fields, refs, scoped, engine),
  };
  out['prisma/schema.prisma'] =
    withBackRelations.trimEnd() + '\n' + r.prismaModel(n, fields, refs, scoped, engine);
  out['src/app.module.ts'] = appModule;
  out['src/common/permissions.ts'] = perms;
  if (demo) out[DEMO_INDEX] = withDemo(readFileSync(path(DEMO_INDEX), 'utf8'), n);
  await writeAll(o.root, out);
  prismaFormat(o.root);
  return Object.keys(out);
}

/**
 * The models the ref fields point at, found by table in the schema, and the schema with the
 * reverse list (`units Unit[]`) added to each. Two refs to the same model, or one to the module
 * itself, get named relations (Prisma needs them), and reverse lists named after the field
 * (`transfersByFromAccount`, `categoriesByParent`).
 */
function resolveRefs(
  schema: string,
  n: Names,
  fields: Field[],
  scoped: boolean,
): { refs: r.Ref[]; schema: string } {
  const models = parseModels(schema);
  const tableOf = (f: Field) => f.ref!.replace(/-/g, '_');
  const refFields = fields.filter((f) => f.type === 'ref');
  const refs: r.Ref[] = [];
  let out = schema;
  for (const field of refFields) {
    const table = tableOf(field);
    const self = table === n.table;
    if (self && !field.optional)
      throw new MakeError(
        `${field.name}: a ref to its own module must be optional (${field.name}:ref:${field.ref}?), or the first record could never be made`,
      );
    if (scoped && table === 'organizations')
      throw new MakeError(
        `${field.name}: every record already belongs to its organization (organizationId); a ref to an organization is not generated`,
      );
    const target = self ? undefined : models.find((m) => m.table === table);
    if (!self && !target)
      throw new MakeError(`${field.name}: no model for "${field.ref}" (make that module first)`);
    const named = self || refFields.filter((f) => tableOf(f) === table).length > 1;
    const suffix = pascal(relationName(field));
    const relation = named ? `${n.model}${suffix}` : undefined;
    const back = named ? `${n.camel}By${suffix}` : n.camel;
    const model = self ? n.model : target!.name;
    if (self) {
      if (fields.some((f) => f.name === back || (f.type === 'ref' && relationName(f) === back)))
        throw new MakeError(`${n.model} already has a field named ${back}`);
    } else {
      if (target!.fields.some((f) => f.name === back))
        throw new MakeError(`${target!.name} already has a field named ${back}`);
      out = withList(
        out,
        target!.name,
        `  ${back} ${n.model}[]${relation ? ` @relation("${relation}")` : ''}`,
      );
    }
    refs.push({
      field,
      model,
      modelCamel: model.charAt(0).toLowerCase() + model.slice(1),
      table,
      relation,
      back,
      self,
      known: self ? knownBy(ownText(fields)) : knownBy(textFields(target!)),
      // Found among the organization's own records, or its members, or anywhere.
      scope: !scoped
        ? 'none'
        : self || target!.fields.some((f) => f.name === 'organizationId')
          ? 'organization'
          : target!.name === 'User'
            ? 'member'
            : 'none',
    });
  }
  if (scoped) {
    const organization = models.find((m) => m.name === 'Organization')!;
    if (organization.fields.some((f) => f.name === n.camel))
      throw new MakeError(`Organization already has a field named ${n.camel}`);
    out = withList(out, 'Organization', `  ${n.camel} ${n.model}[]`);
  }
  return { refs, schema: out };
}

interface TextField {
  field: string;
  column: string;
  unique: boolean;
}

/** A model's own short texts: never an id, a secret, or a column the database keeps. */
const textFields = (model: Model): TextField[] =>
  model.fields
    .filter(
      (f) =>
        f.type === 'String' &&
        !f.list &&
        !/@id\b|@db\.(Uuid|Char\(36\))|dbgenerated/.test(f.attrs) &&
        !/^(?:search|sound)Text$|password|secret|hash|token/i.test(f.name),
    )
    .map((f) => ({
      field: f.name,
      column: /@map\("([^"]+)"\)/.exec(f.attrs)?.[1] ?? f.name,
      unique: /@unique\b/.test(f.attrs),
    }));

/** The same, of the module being made. */
const ownText = (fields: Field[]): TextField[] =>
  fields
    .filter((f) => f.type === 'string' || f.type === 'mobile')
    .map((f) => ({ field: f.name, column: f.column, unique: false }));

/** What a file calls a record: its name (else its first text), and a person's email. */
function knownBy(texts: TextField[]): r.Ref['known'] {
  const first = texts.find((t) => t.field === 'name') ?? texts[0];
  const email = texts.find((t) => t.field === 'email' && t.unique && t !== first);
  return [first, email]
    .filter((t): t is TextField => t !== undefined)
    .map(({ field, column }) => ({ field, column }));
}

/** The schema with `line` (a reverse list) added to the model, before its `@@` attributes. */
function withList(schema: string, model: string, line: string): string {
  // The model as it is now: an earlier ref of this module may have added its own line.
  const current = parseModels(schema).find((m) => m.name === model)!;
  const at = current.text.search(/\n\n {2}@@/);
  const edited =
    at >= 0
      ? `${current.text.slice(0, at)}\n${line}${current.text.slice(at)}`
      : current.text.replace(/\n\}$/, `\n${line}\n}`);
  return schema.replace(current.text, edited);
}

const pascal = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export {
  AI_AGENT_NAMES,
  AI_AGENTS,
  AI_SKILLS,
  aiInstall,
  DEFAULT_AI_AGENTS,
  guidelinesOf,
  installedPackages,
  parseAgents,
  projectFeatures,
  savedAgents,
  withBlock,
  withMcpServer,
  withoutBlock,
  type AiAgent,
  type AiInstallOptions,
  type AiInstallResult,
  type InstalledPackage,
} from './ai';
export {
  DEV_MCP_INSTRUCTIONS,
  devTools,
  prismaReadOnly,
  QUERY_ROW_LIMIT,
  type DevTool,
  type DevToolsOptions,
  type ReadOnlyQuery,
} from './dev-mcp';
export { devMcpServer, serveDevMcp } from './dev-mcp-server';
