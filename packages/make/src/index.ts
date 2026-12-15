import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseFields, type Field } from './fields';
import { names, type Names } from './names';
import { nextMigrationStamp, prismaFormat } from './project';
import * as r from './render';
import { fixtures, parseEnums, parseModels } from './schema';
import { relationName } from './types';
import { insertBefore, MakeError, writeAll } from './write';

export { FIELD_TYPES, parseFields, type Field, type FieldType } from './fields';
export { names, singularize, type Names } from './names';
export { insertBefore, MakeError } from './write';
export { makeJob, type MakeJobOptions } from './job';
export { vendor, vendorOff, workspaceMembers, type VendorOptions } from './vendor';
export { nextMigrationStamp } from './project';
export { removeModule, type RemoveModuleOptions, type Removed } from './remove';
export {
  describeResource,
  makePage,
  PAGE_MARKERS,
  parseLabels,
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
  /** For the migration's folder name. */
  now: Date;
}

/**
 * Writes a whole feature into a project started from `create-rawasi`: the Prisma model and
 * its migration, repository, service, controller, DTOs, module, a service spec and an e2e spec;
 * registers the module and its permissions. Refuses to overwrite anything. Returns the files
 * written or changed, relative to `root`.
 */
export async function makeModule(o: MakeModuleOptions): Promise<string[]> {
  const n = names(o.resource, o.singular);
  // An enum is named after its model and field: Unit + kind → UnitKind, UNIT_KIND_VALUES.
  const modelConstant = n.model.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
  const fields = parseFields(o.fields).map((f) =>
    f.type === 'enum'
      ? {
          ...f,
          enumName: n.model + f.name.charAt(0).toUpperCase() + f.name.slice(1),
          enumConst: `${modelConstant}_${f.column.toUpperCase()}_VALUES`,
        }
      : f,
  );
  const path = (...p: string[]) => join(o.root, ...p);

  const files = {
    schema: path('prisma/schema.prisma'),
    appModule: path('src/app.module.ts'),
    permissions: path('src/common/permissions.ts'),
  };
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
  const { refs, schema: withBackRelations } = resolveRefs(schema, n, fields);
  const setup = fixtures(
    parseModels(schema),
    refs.filter((ref) => !ref.self).map((ref) => ref.model),
    parseEnums(schema),
  );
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
      r.catalogEntry(n, o.labelAr ?? n.title),
      'src/common/permissions.ts',
    ),
    MARKERS.permissions,
    r.permissionsEntry(n),
    'src/common/permissions.ts',
  );

  const sf = r.singularFile(n);
  const out: Record<string, string> = {
    [`src/modules/${n.kebab}/${n.kebab}.module.ts`]: r.nestModule(n),
    ...(fields.some((f) => f.type === 'enum')
      ? { [`src/modules/${n.kebab}/${n.kebab}.enums.ts`]: r.enumsFile(n, fields) }
      : {}),
    [`src/modules/${n.kebab}/${n.kebab}.controller.ts`]: r.controller(n, fields),
    [`src/modules/${n.kebab}/${n.kebab}.service.ts`]: r.service(n, fields, refs),
    [`src/modules/${n.kebab}/${n.kebab}.repository.ts`]: r.repository(n, fields, refs),
    [`src/modules/${n.kebab}/interfaces/${n.kebab}.repository.interface.ts`]: r.repositoryInterface(
      n,
      fields,
      refs,
    ),
    [`src/modules/${n.kebab}/interfaces/${n.kebab}.service.interface.ts`]: r.serviceInterface(
      n,
      fields,
    ),
    [`src/modules/${n.kebab}/dto/create-${sf}.dto.ts`]: r.createDto(n, fields),
    [`src/modules/${n.kebab}/dto/update-${sf}.dto.ts`]: r.updateDto(n),
    [`src/modules/${n.kebab}/dto/filter-${sf}.dto.ts`]: r.filterDto(n, fields),
    [`src/modules/${n.kebab}/dto/${sf}-response.dto.ts`]: r.responseDto(n, fields),
    [`src/modules/${n.kebab}/tests/${n.kebab}.service.spec.ts`]: r.serviceSpec(n, fields, refs),
    [`test/e2e/${n.kebab}.e2e-spec.ts`]: r.e2eSpec(n, fields, refs, setup),
    [`prisma/migrations/${nextMigrationStamp(o.root, o.now)}_${n.table}/migration.sql`]:
      r.migrationSql(n, fields, refs),
  };
  out['prisma/schema.prisma'] = withBackRelations.trimEnd() + '\n' + r.prismaModel(n, fields, refs);
  out['src/app.module.ts'] = appModule;
  out['src/common/permissions.ts'] = perms;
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
function resolveRefs(schema: string, n: Names, fields: Field[]): { refs: r.Ref[]; schema: string } {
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
      const line = `  ${back} ${n.model}[]${relation ? ` @relation("${relation}")` : ''}`;
      // The model as it is now: an earlier ref of this module may have added its own line.
      const current = parseModels(out).find((m) => m.name === target!.name)!;
      const at = current.text.search(/\n\n {2}@@/);
      const edited =
        at >= 0
          ? `${current.text.slice(0, at)}\n${line}${current.text.slice(at)}`
          : current.text.replace(/\n\}$/, `\n${line}\n}`);
      out = out.replace(current.text, edited);
    }
    refs.push({
      field,
      model,
      modelCamel: model.charAt(0).toLowerCase() + model.slice(1),
      table,
      relation,
      back,
      self,
    });
  }
  return { refs, schema: out };
}

const pascal = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
