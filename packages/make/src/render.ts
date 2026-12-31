import { ARABIC_COLLATION_SQL, SEARCH_KEY_SQL } from '@rawasi/shared';
import type { SqlEngine } from './engine';
import type { Field } from './fields';
import type { Names } from './names';
import {
  enums,
  filterable,
  ID,
  isId,
  labelField,
  nameFields,
  relationName,
  searchable,
  searchColumn,
  spec,
  tsType,
} from './types';

/** A ref field and the model it points at, as the schema names it. */
export interface Ref {
  field: Field;
  /** `Property` */
  model: string;
  /** `property`: the Prisma client delegate. */
  modelCamel: string;
  /** `properties` */
  table: string;
  /**
   * Prisma's name for the relation (`TransferFromAccount`), when it needs one: two refs to the
   * same model, or a model pointing at itself. Absent otherwise.
   */
  relation?: string;
  /** The reverse list on the model it points at (`units`, or `transfersByFromAccount`). */
  back: string;
  /** Points at its own module (`parentId:ref:categories?`). */
  self: boolean;
  /**
   * Where its record must be found, in a module kept per organization: among the organization's
   * own records (a model with an `organizationId`, the module itself included), among its members
   * (a person, `ref:users`), or anywhere (a table of the whole app). Always `none` in a project
   * without organizations.
   */
  scope: 'organization' | 'member' | 'none';
  /**
   * What its record is called, for a person reading a file: its fields and their columns, the
   * first the one shown (`name`; a person's `name`, then `email`). None: its id.
   */
  known: { field: string; column: string }[];
}

/** The parameter every layer of a module kept per organization takes first. */
const orgParam = (scoped: boolean) => (scoped ? 'organizationId: string, ' : '');
const orgArg = (scoped: boolean) => (scoped ? 'organizationId, ' : '');

/** Joins lines, dropping `null` (a line that does not apply to this module). */
export type Part = string | null | false | undefined | readonly Part[];
const flatten = (p: Part): string[] =>
  Array.isArray(p) ? (p as readonly Part[]).flatMap(flatten) : typeof p === 'string' ? [p] : [];
export const lines = (...l: Part[]) => l.flatMap(flatten).join('\n') + '\n';

const conv = (f: Field, v: string, dir: 'fromDb' | 'toDb') => {
  const fn = spec(f)[dir];
  if (!fn) return v;
  return f.optional ? `${v} === null ? null : ${fn(v)}` : fn(v);
};

// ── Prisma and SQL ────────────────────────────────────────────────────────────

/** A type as the schema says it: `String @db.Uuid` → the scalar, and what follows the name. */
const written = (type: { prisma: string }) => {
  const [scalar, ...attrs] = type.prisma.split(' ');
  return { scalar: scalar!, attrs };
};

/** An instant's column: when a record was made and last changed. */
const INSTANT = (engine: SqlEngine) =>
  engine === 'mysql'
    ? { attr: '@db.DateTime(3)', sql: 'DATETIME(3)', now: 'CURRENT_TIMESTAMP(3)' }
    : { attr: '@db.Timestamptz(3)', sql: 'TIMESTAMPTZ(3)', now: 'CURRENT_TIMESTAMP' };

export function prismaModel(
  n: Names,
  fields: Field[],
  refs: Ref[] = [],
  scoped = false,
  engine: SqlEngine = 'postgresql',
): string {
  const search = searchColumn(fields, engine);
  const sound = searchColumn(fields, engine, 'sound');
  const id = written(ID[engine]).attrs.join(' ');
  const instant = INSTANT(engine).attr;
  // Aligned the way `prisma format` aligns: names, then types, then attributes.
  const width = Math.max(
    scoped ? 'organizationId'.length : 9,
    search ? 'searchText'.length : 0,
    ...fields.map((f) => f.name.length),
    ...refs.map((r) => relationName(r.field).length),
  );
  const pad = (s: string) => s.padEnd(width);
  const type = (f: Field) => written(spec(f).column[engine]).scalar + (f.optional ? '?' : '');
  const relType = (r: Ref) => r.model + (r.field.optional ? '?' : '');
  const typeWidth = Math.max(
    scoped ? 'Organization'.length : 8,
    ...fields.map((f) => type(f).length),
    ...refs.map((r) => relType(r).length),
  );
  const row = (f: Field) => {
    const { attrs } = written(spec(f).column[engine]);
    const map = f.column !== f.name ? [`@map("${f.column}")`] : [];
    const own =
      `  ${pad(f.name)} ${type(f).padEnd(typeWidth)} ${[...map, ...attrs].join(' ')}`.trimEnd();
    const r = refs.find((x) => x.field.name === f.name);
    // Restrict: a record others point at is not deleted under them (the service answers 409).
    return r
      ? [
          own,
          `  ${pad(relationName(f))} ${relType(r).padEnd(typeWidth)} @relation(${r.relation ? `"${r.relation}", ` : ''}fields: [${f.name}], references: [id], onDelete: Restrict)`,
        ]
      : [own];
  };
  return lines(
    '',
    `/// ${n.title} (made by \`rawasi make:module\`; change it here and in a new migration).`,
    `model ${n.model} {`,
    `  ${pad('id')} ${'String'.padEnd(typeWidth)} @id @default(uuid()) ${id}`,
    // Whose record it is: every query filters by it, and an organization's records go with it.
    scoped
      ? [
          `  ${pad('organizationId')} ${'String'.padEnd(typeWidth)} @map("organization_id") ${id}`,
          `  ${pad('organization')} ${'Organization'.padEnd(typeWidth)} @relation(fields: [organizationId], references: [id], onDelete: Cascade)`,
        ]
      : null,
    fields.flatMap(row),
    // What `search` matches, kept by the database and never written: the texts, Arabic spellings
    // meeting, and the names as they sound, in either language.
    search ? `  ${pad('searchText')} ${'String?'.padEnd(typeWidth)} ${search.prisma}` : null,
    sound ? `  ${pad('soundText')} ${'String?'.padEnd(typeWidth)} ${sound.prisma}` : null,
    `  ${pad('createdAt')} ${'DateTime'.padEnd(typeWidth)} @default(now()) @map("created_at") ${instant}`,
    `  ${pad('updatedAt')} ${'DateTime'.padEnd(typeWidth)} @updatedAt @map("updated_at") ${instant}`,
    // A model pointing at itself keeps the reverse list too.
    refs.filter((r) => r.self).map((r) => `  ${r.back} ${n.model}[] @relation("${r.relation}")`),
    '',
    scoped ? `  @@index([organizationId, createdAt])` : `  @@index([createdAt])`,
    fields.filter(isId).map((f) => `  @@index([${f.name}])`),
    `  @@map("${n.table}")`,
    '}',
    enums(fields).map((f) => ['', `enum ${f.enumName} {`, f.values!.map((v) => `  ${v}`), '}']),
  );
}

/** The longest name each engine takes (PostgreSQL cuts a longer one, MySQL refuses it). */
const LONGEST_NAME: Record<SqlEngine, number> = { postgresql: 63, mysql: 64 };

/** An index's or a foreign key's name as Prisma makes it: cut where the engine would. */
const constraintName = (engine: SqlEngine, parts: string[], ending: string) =>
  parts.join('_').slice(0, LONGEST_NAME[engine] - ending.length) + ending;

export function migrationSql(
  n: Names,
  fields: Field[],
  refs: Ref[] = [],
  scoped = false,
  engine: SqlEngine = 'postgresql',
): string {
  const mysql = engine === 'mysql';
  const q = (name: string) => (mysql ? `\`${name}\`` : `"${name}"`);
  const id = ID[engine].sql;
  const instant = INSTANT(engine);
  const search = searchColumn(fields, engine);
  const sound = searchColumn(fields, engine, 'sound');
  const cols = [
    `    ${q('id')} ${id} NOT NULL,`,
    ...(scoped ? [`    ${q('organization_id')} ${id} NOT NULL,`] : []),
    // PostgreSQL sorts text as Arabic reads (rawasi_ar): «أحمد» beside «احمد», «9» before «10».
    ...fields.map(
      (f) =>
        `    ${q(f.column)} ${spec(f).column[engine].sql}${f.type === 'string' && !mysql ? ' COLLATE rawasi_ar' : ''}${f.optional ? (mysql ? ' NULL' : '') : ' NOT NULL'},`,
    ),
    ...(search ? [`    ${q('search_text')} ${search.sql},`] : []),
    ...(sound ? [`    ${q('sound_text')} ${sound.sql},`] : []),
    `    ${q('created_at')} ${instant.sql} NOT NULL DEFAULT ${instant.now},`,
    `    ${q('updated_at')} ${instant.sql} NOT NULL,`,
  ];
  const indexes = [
    scoped ? ['organization_id', 'created_at'] : ['created_at'],
    ...fields.filter(isId).map((f) => [f.column]),
  ].map((cs) => ({
    name: q(constraintName(engine, [n.table, ...cs], '_idx')),
    columns: cs.map(q).join(', '),
  }));
  const foreign = (column: string, table: string, onDelete: string) =>
    `ALTER TABLE ${q(n.table)} ADD CONSTRAINT ${q(constraintName(engine, [n.table, column], '_fkey'))} FOREIGN KEY (${q(column)}) REFERENCES ${q(table)}(${q('id')}) ON DELETE ${onDelete} ON UPDATE CASCADE;`;
  const texts = fields.some((f) => f.type === 'string');
  return lines(
    `-- One table: ${n.table}`,
    // What its text columns need in PostgreSQL, made here too (both are safe to repeat), so a
    // project started before them still migrates: the Arabic order, and the search function. Not
    // the one names are kept by: the project's own migration has it, in step with its columns.
    texts && !mysql ? [ARABIC_COLLATION_SQL, SEARCH_KEY_SQL, ''] : null,
    // MySQL keeps an enum's values on its column.
    mysql
      ? null
      : enums(fields).map(
          (f) =>
            `CREATE TYPE "${f.enumName}" AS ENUM (${f.values!.map((v) => `'${v}'`).join(', ')});`,
        ),
    enums(fields).length && !mysql ? '' : null,
    `CREATE TABLE ${q(n.table)} (`,
    cols,
    '',
    mysql
      ? [
          indexes.map((i) => `    INDEX ${i.name}(${i.columns}),`),
          '    PRIMARY KEY (`id`)',
          ') DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;',
        ]
      : [
          `    CONSTRAINT "${n.table}_pkey" PRIMARY KEY ("id")`,
          ');',
          '',
          indexes.map((i) => `CREATE INDEX ${i.name} ON ${q(n.table)}(${i.columns});`),
        ],
    refs.length || scoped ? '' : null,
    scoped ? foreign('organization_id', 'organizations', 'CASCADE') : null,
    refs.map((r) => foreign(r.field.column, r.table, 'RESTRICT')),
  );
}

/** `<module>.enums.ts`: each enum's values and its type, shared by the DTOs and the repository. */
export function enumsFile(n: Names, fields: Field[]): string {
  return lines(
    enums(fields)
      .flatMap((f) => [
        `/** The values of ${n.model}.${f.name}: the database's ${f.enumName} enum. A new value needs a migration. */`,
        `export const ${f.enumConst} = [${f.values!.map((v) => `'${v}'`).join(', ')}] as const;`,
        `export type ${f.enumName} = (typeof ${f.enumConst})[number];`,
        '',
      ])
      .slice(0, -1),
  );
}

/** The import line for a module's enum types (and constants, when `values` is true). */
const enumImport = (n: Names, fields: Field[], from: string, values: boolean) => {
  const e = enums(fields);
  if (e.length === 0) return null;
  const names = e.flatMap((f) => (values ? [f.enumConst!, `type ${f.enumName!}`] : [f.enumName!]));
  return `import ${values ? '' : 'type '}{ ${names.join(', ')} } from '${from}${n.kebab}.enums';`;
};

// ── Interfaces ────────────────────────────────────────────────────────────────

export function repositoryInterface(
  n: Names,
  fields: Field[],
  refs: Ref[] = [],
  scoped = false,
  sheets = false,
): string {
  const org = orgParam(scoped);
  return lines(
    `import type { Db } from '../../../database/prisma.service';`,
    enumImport(n, fields, '../', false),
    '',
    `export const ${n.constant}_REPOSITORY = Symbol('${n.constant}_REPOSITORY');`,
    '',
    `/** A ${n.model} as the API shows it. */`,
    `export interface ${n.model}View {`,
    '  id: string;',
    fields.map((f) => `  ${f.name}: ${tsType(f)};`),
    '  createdAt: Date;',
    '  updatedAt: Date;',
    '}',
    '',
    `export interface ${n.model}Data {`,
    fields.map((f) => `  ${f.name}${f.optional ? '?' : ''}: ${tsType(f)};`),
    '}',
    '',
    labelField(fields)
      ? [
          `/** A ${n.model} in a picker: its id and what it is called. */`,
          `export interface ${n.model}Option {`,
          '  id: string;',
          '  label: string;',
          '}',
          '',
        ]
      : null,
    `export interface ${n.model}Filter {`,
    searchable(fields).length ? '  search?: string;' : null,
    filterable(fields).map((f) => `  ${f.name}?: ${spec(f).ts};`),
    '  skip: number;',
    '  take: number;',
    '}',
    '',
    scoped
      ? "/** Every method acts in one organization: its records only, never another's. */"
      : null,
    `export interface I${n.pascal}Repository {`,
    `  findPage(${org}q: ${n.model}Filter, db?: Db): Promise<{ rows: ${n.model}View[]; total: number }>;`,
    labelField(fields)
      ? [
          "  /** A picker's rows, the `ids` given first. */",
          '  lookup(',
          scoped ? '    organizationId: string,' : null,
          '    q: { search?: string; skip: number; take: number; ids: string[] },',
          '    db?: Db,',
          `  ): Promise<{ rows: ${n.model}Option[]; total: number }>;`,
        ]
      : null,
    sheets
      ? [
          refs.length
            ? "  /** The whole list with those filters, newest first, for a file: a ref is its record's name. */"
            : '  /** The whole list with those filters, newest first, for a file. */',
          `  exportRows(${org}q: Omit<${n.model}Filter, 'skip' | 'take'>, db?: Db): AsyncIterable<Record<string, unknown>>;`,
        ]
      : null,
    `  findById(${org}id: string, db?: Db): Promise<${n.model}View | null>;`,
    `  create(${org}data: ${n.model}Data, db?: Db): Promise<${n.model}View>;`,
    `  update(${org}id: string, data: Partial<${n.model}Data>, db?: Db): Promise<${n.model}View>;`,
    `  delete(${org}id: string, db?: Db): Promise<void>;`,
    refs.map((r) => [
      r.scope === 'member'
        ? `  /** Whether the person is one of the organization's members. */`
        : null,
      `  ${relationName(r.field)}Exists(${org}id: string, db?: Db): Promise<boolean>;`,
    ]),
    '}',
  );
}

export function serviceInterface(
  n: Names,
  fields: Field[] = [],
  scoped = false,
  sheets = false,
): string {
  const label = labelField(fields);
  const org = orgParam(scoped);
  return lines(
    `import type { ListQuery${label ? ', LookupQueryDto' : ''} } from '@rawasi/nest-common';`,
    `import type { Paginated } from '@rawasi/shared';`,
    `import type { Create${n.model}Dto } from '../dto/create-${singularFile(n)}.dto';`,
    `import type { ${sheets ? `Export${n.model}Dto, ` : ''}Filter${n.model}Dto } from '../dto/filter-${singularFile(n)}.dto';`,
    `import type { ${label ? `${n.model}OptionDto, ` : ''}${n.model}ResponseDto } from '../dto/${singularFile(n)}-response.dto';`,
    `import type { Update${n.model}Dto } from '../dto/update-${singularFile(n)}.dto';`,
    '',
    `export const ${n.constant}_SERVICE = Symbol('${n.constant}_SERVICE');`,
    '',
    scoped
      ? '/** Every method acts in the organization the request acts in (`@OrganizationId()`). */'
      : null,
    `export interface I${n.pascal}Service {`,
    // A plain object works too, so a job can call list() without building the DTO.
    `  list(${org}q: ListQuery<Filter${n.model}Dto>): Promise<Paginated<${n.model}ResponseDto>>;`,
    label
      ? `  lookup(${org}q: ListQuery<LookupQueryDto>): Promise<Paginated<${n.model}OptionDto>>;`
      : null,
    sheets
      ? [
          '  /** The whole list with its filters, a row at a time: what a file of it holds. */',
          `  exportRows(${org}q: Omit<Export${n.model}Dto, 'format'>): AsyncIterable<Record<string, unknown>>;`,
        ]
      : null,
    `  get(${org}id: string): Promise<${n.model}ResponseDto>;`,
    `  create(${org}dto: Create${n.model}Dto): Promise<${n.model}ResponseDto>;`,
    `  update(${org}id: string, dto: Update${n.model}Dto): Promise<${n.model}ResponseDto>;`,
    `  remove(${org}id: string): Promise<void>;`,
    '}',
  );
}

/** `invoice-item`: the kebab singular, for DTO file names. */
export const singularFile = (n: Names) =>
  n.model.replace(/[A-Z]/g, (c, i: number) => (i ? '-' : '') + c.toLowerCase());

// ── Repository ────────────────────────────────────────────────────────────────

export function repository(
  n: Names,
  fields: Field[],
  refs: Ref[] = [],
  scoped = false,
  sheets = false,
  ordered = false,
): string {
  const search = searchable(fields);
  const mobiles = search.filter((f) => f.type === 'mobile');
  const texts = search.filter((f) => f.type === 'string');
  // The starter's `nameSearch`, for a module with a name: its texts and how the names sound.
  const sounds = nameFields(fields).length > 0;
  const filters = filterable(fields);
  const label = labelField(fields);
  // The starter's `byName`, over the search text a string label begins.
  const byName = ordered && label?.type === 'string';
  const org = orgParam(scoped);
  // `{ id }`, or `{ id, organizationId }`: a record of another organization is never found.
  const own = scoped ? '{ id, organizationId }' : '{ id }';
  // The list's filters, one a line: in findPage, or (with exports) shared with them.
  const conditions = [
    scoped ? '      organizationId,' : null,
    search.length ? '      ...searchWhere(q.search),' : null,
    filters.map((f) => `      ...(q.${f.name} !== undefined ? { ${f.name}: q.${f.name} } : {}),`),
  ];
  const asked = search.length > 0 || filters.length > 0;
  const shared = [
    mobiles.length ? 'mobileSearchDigits' : null,
    texts.length && !sounds ? 'searchKey' : null,
  ].filter(Boolean);
  const named = refs.filter((r) => r.known.length);
  const exists = (r: Ref) =>
    r.scope === 'member'
      ? '    return (await db.membership.count({ where: { organizationId, userId: id } })) > 0;'
      : `    return (await db.${r.modelCamel}.count({ where: ${r.scope === 'organization' ? '{ id, organizationId }' : '{ id }'} })) > 0;`;
  return lines(
    `import { Injectable } from '@nestjs/common';`,
    shared.length ? `import { ${shared.join(', ')} } from '@rawasi/shared';` : null,
    `import type { Prisma } from '../../generated/prisma';`,
    byName ? "import { byName } from '../../database/engine';" : null,
    sounds ? "import { nameSearch } from '../../database/name-search';" : null,
    sheets ? "import { newestFirst } from '../../database/newest-first';" : null,
    `import { PrismaService, type Db } from '../../database/prisma.service';`,
    'import type {',
    `  I${n.pascal}Repository,`,
    `  ${n.model}Data,`,
    `  ${n.model}Filter,`,
    label ? `  ${n.model}Option,` : null,
    `  ${n.model}View,`,
    `} from './interfaces/${n.kebab}.repository.interface';`,
    '',
    `type Row = Prisma.${n.model}GetPayload<object>;`,
    '',
    `const toView = (r: Row): ${n.model}View => ({`,
    '  id: r.id,',
    fields.map((f) => `  ${f.name}: ${conv(f, `r.${f.name}`, 'fromDb')},`),
    '  createdAt: r.createdAt,',
    '  updatedAt: r.updatedAt,',
    '});',
    '',
    // Unchecked: ids as plain columns, so a uuid field still compiles once it becomes a relation.
    // The organization is the request's, added by create(): never taken from the body.
    scoped
      ? `const toCreate = (d: ${n.model}Data): Omit<Prisma.${n.model}UncheckedCreateInput, 'organizationId'> => ({`
      : `const toCreate = (d: ${n.model}Data): Prisma.${n.model}UncheckedCreateInput => ({`,
    fields.map((f) => {
      const v = `d.${f.name}`;
      const toDb = spec(f).toDb;
      if (!f.optional) return `  ${f.name}: ${toDb ? toDb(v) : v},`;
      return toDb
        ? `  ${f.name}: ${v} === undefined || ${v} === null ? null : ${toDb(v)},`
        : `  ${f.name}: ${v} ?? null,`;
    }),
    '});',
    '',
    `const toUpdate = (d: Partial<${n.model}Data>): Prisma.${n.model}UncheckedUpdateInput => ({`,
    fields.map((f) => {
      const v = `d.${f.name}`;
      const value = f.optional ? conv(f, v, 'toDb') : spec(f).toDb ? spec(f).toDb!(v) : v;
      return `  ...(${v} !== undefined ? { ${f.name}: ${value} } : {}),`;
    }),
    '});',
    '',
    search.length
      ? [
          '/** What `search` matches, for the list and the picker alike. */',
          `const searchWhere = (search: string | undefined): Prisma.${n.model}WhereInput => {`,
          '  if (!search) return {};',
          // A mobile is matched by the digits typed (`0551` finds +966551…), never by a name.
          mobiles.length ? '  const digits = mobileSearchDigits(search);' : null,
          '  return {',
          '    OR: [',
          // The text fields through search_text, kept as searchKey writes them: «احمد» finds «أحمد».
          // The names through sound_text too: "Khalid" finds «خالد».
          sounds
            ? '      ...nameSearch(search),'
            : texts.length
              ? '      { searchText: { contains: searchKey(search) } },'
              : null,
          mobiles.map((f) => `      ...(digits ? [{ ${f.name}: { contains: digits } }] : []),`),
          '    ],',
          '  };',
          '};',
          '',
        ]
      : null,
    sheets
      ? [
          "/** The list's filters: the same for its pages and for a file of all of it. */",
          `const listWhere = (${org}${asked ? '' : '_'}q: Omit<${n.model}Filter, 'skip' | 'take'>): Prisma.${n.model}WhereInput => ({`,
          conditions,
          '});',
          '',
        ]
      : null,
    '@Injectable()',
    `export class ${n.pascal}Repository implements I${n.pascal}Repository {`,
    '  constructor(private readonly prisma: PrismaService) {}',
    '',
    `  async findPage(${org}q: ${n.model}Filter, db: Db = this.prisma) {`,
    sheets
      ? `    const where = listWhere(${orgArg(scoped)}q);`
      : [`    const where: Prisma.${n.model}WhereInput = {`, conditions, '    };'],
    '    const [rows, total] = await Promise.all([',
    `      db.${n.modelCamel}.findMany({`,
    '        where,',
    "        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],",
    '        skip: q.skip,',
    '        take: q.take,',
    '      }),',
    `      db.${n.modelCamel}.count({ where }),`,
    '    ]);',
    '    return { rows: rows.map(toView), total };',
    '  }',
    '',
    label
      ? [
          '  async lookup(',
          scoped ? '    organizationId: string,' : null,
          '    q: { search?: string; skip: number; take: number; ids: string[] },',
          '    db: Db = this.prisma,',
          '  ) {',
          `    const select = { id: true, ${label.name}: true } as const;`,
          scoped
            ? `    const where: Prisma.${n.model}WhereInput = { organizationId, ...searchWhere(q.search) };`
            : '    const where = searchWhere(q.search);',
          '    const [rows, total, pinned] = await Promise.all([',
          `      db.${n.modelCamel}.findMany({`,
          '        where,',
          '        select,',
          byName
            ? `        orderBy: [...byName(${label.name === 'name' ? '' : `'${label.name}'`}), { id: 'asc' }],`
            : `        orderBy: [{ ${label.name}: 'asc' }, { id: 'asc' }],`,
          '        skip: q.skip,',
          '        take: q.take,',
          '      }),',
          `      db.${n.modelCamel}.count({ where }),`,
          '      q.skip === 0 && q.ids.length > 0',
          `        ? db.${n.modelCamel}.findMany({ where: { ${scoped ? 'organizationId, ' : ''}id: { in: q.ids } }, select })`,
          '        : Promise.resolve([]),',
          '    ]);',
          `    const option = (r: { id: string; ${label.name}: string${label.optional ? ' | null' : ''} }): ${n.model}Option => ({`,
          '      id: r.id,',
          `      label: r.${label.name}${label.optional ? " ?? ''" : ''},`,
          '    });',
          '    const pinnedIds = new Set(pinned.map((r) => r.id));',
          '    return {',
          '      rows: [...pinned, ...rows.filter((r) => !pinnedIds.has(r.id))].map(option),',
          '      total,',
          '    };',
          '  }',
          '',
        ]
      : null,
    sheets
      ? [
          `  exportRows(${org}q: Omit<${n.model}Filter, 'skip' | 'take'>, db: Db = this.prisma) {`,
          `    const where = listWhere(${orgArg(scoped)}q);`,
          '    return newestFirst(async (after, take) => {',
          `      const rows = await db.${n.modelCamel}.findMany({`,
          '        where: { AND: [where, after] },',
          "        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],",
          '        take,',
          named.length
            ? `        include: { ${named.map((r) => `${relationName(r.field)}: { select: { ${r.known[0]!.field}: true } }`).join(', ')} },`
            : null,
          '      });',
          named.length
            ? [
                '      return rows.map((r) => ({',
                '        ...toView(r),',
                named.map(
                  (r) =>
                    `        ${r.field.name}: r.${relationName(r.field)}${r.field.optional ? '?' : ''}.${r.known[0]!.field}${r.field.optional ? ' ?? null' : ''},`,
                ),
                '      }));',
              ]
            : '      return rows.map((r) => ({ ...toView(r) }));',
          '    });',
          '  }',
          '',
        ]
      : null,
    `  async findById(${org}id: string, db: Db = this.prisma) {`,
    scoped
      ? `    const row = await db.${n.modelCamel}.findFirst({ where: { id, organizationId } });`
      : `    const row = await db.${n.modelCamel}.findUnique({ where: { id } });`,
    '    return row ? toView(row) : null;',
    '  }',
    '',
    `  async create(${org}data: ${n.model}Data, db: Db = this.prisma) {`,
    scoped
      ? `    return toView(await db.${n.modelCamel}.create({ data: { ...toCreate(data), organizationId } }));`
      : `    return toView(await db.${n.modelCamel}.create({ data: toCreate(data) }));`,
    '  }',
    '',
    `  async update(${org}id: string, data: Partial<${n.model}Data>, db: Db = this.prisma) {`,
    `    return toView(await db.${n.modelCamel}.update({ where: ${own}, data: toUpdate(data) }));`,
    '  }',
    '',
    `  async delete(${org}id: string, db: Db = this.prisma) {`,
    `    await db.${n.modelCamel}.delete({ where: ${own} });`,
    '  }',
    refs.map((r) => [
      '',
      `  async ${relationName(r.field)}Exists(${org}id: string, db: Db = this.prisma) {`,
      exists(r),
      '  }',
    ]),
    '}',
  );
}

// ── DTOs ──────────────────────────────────────────────────────────────────────

export function createDto(n: Names, fields: Field[]): string {
  const used = new Set(
    fields.flatMap((f) => spec(f).validators.map((v) => /^@(\w+)/.exec(v)![1]!)),
  );
  if (fields.some((f) => f.optional)) used.add('IsOptional');
  const common = ['IsSaudiMobile'].filter((d) => used.has(d));
  const validator = [...used]
    .filter((d) => d !== 'Transform' && d !== 'Type' && !common.includes(d))
    .sort();
  const transformer = ['Transform', 'Type'].filter((d) => used.has(d));
  const prop = (f: Field) => {
    const s = spec(f);
    const api = [s.api, f.optional ? 'nullable: true' : ''].filter(Boolean).join(', ');
    return [
      `  @${f.optional ? 'ApiPropertyOptional' : 'ApiProperty'}(${api ? `{ ${api} }` : ''})`,
      f.optional ? '  @IsOptional()' : null,
      s.validators.map((v) => `  ${v}`),
      `  ${f.name}${f.optional ? '?' : ''}: ${tsType(f)};`,
      '',
    ];
  };
  return lines(
    `import { ${fields.some((f) => !f.optional) ? 'ApiProperty' : ''}${fields.some((f) => !f.optional) && fields.some((f) => f.optional) ? ', ' : ''}${fields.some((f) => f.optional) ? 'ApiPropertyOptional' : ''} } from '@nestjs/swagger';`,
    transformer.length ? `import { ${transformer.join(', ')} } from 'class-transformer';` : null,
    `import { ${validator.join(', ')} } from 'class-validator';`,
    common.length ? `import { ${common.join(', ')} } from '@rawasi/nest-common';` : null,
    enumImport(n, fields, '../', true),
    '',
    used.has('Transform')
      ? "const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);\n"
      : null,
    used.has('Matches')
      ? '/** A civil date: `YYYY-MM-DD`. */\nconst CIVIL_DATE = /^\\d{4}-\\d{2}-\\d{2}$/;\n'
      : null,
    `export class Create${n.model}Dto {`,
    fields.flatMap(prop).slice(0, -1),
    '}',
  );
}

export function updateDto(n: Names): string {
  return lines(
    `import { PartialType } from '@nestjs/swagger';`,
    `import { Create${n.model}Dto } from './create-${singularFile(n)}.dto';`,
    '',
    // What the record must have may be left out of a change, never emptied: null is a field error.
    `export class Update${n.model}Dto extends PartialType(Create${n.model}Dto, { skipNullProperties: false }) {}`,
  );
}

export function filterDto(n: Names, fields: Field[], sheets = false): string {
  const base = searchable(fields).length ? 'SearchPaginationQueryDto' : 'PaginationQueryDto';
  const filters = filterable(fields);
  const v = new Set(['IsOptional']);
  if (filters.some((f) => isId(f))) v.add('IsUUID');
  if (filters.some((f) => f.type === 'boolean')) v.add('IsBoolean');
  if (filters.some((f) => f.type === 'enum')) v.add('IsIn');
  return lines(
    filters.length || sheets
      ? `import { ${[filters.length ? 'ApiPropertyOptional' : null, sheets ? 'IntersectionType, OmitType' : null].filter(Boolean).join(', ')} } from '@nestjs/swagger';`
      : null,
    filters.some((f) => f.type === 'boolean')
      ? `import { Transform } from 'class-transformer';`
      : null,
    filters.length ? `import { ${[...v].sort().join(', ')} } from 'class-validator';` : null,
    `import { ${base} } from '@rawasi/nest-common';`,
    sheets ? "import { SheetFormatDto } from '../../spreadsheets/dto/spreadsheets.dto';" : null,
    enumImport(n, fields, '../', true),
    '',
    filters.length
      ? [
          `export class Filter${n.model}Dto extends ${base} {`,
          filters
            .flatMap((f) => [
              isId(f)
                ? `  @ApiPropertyOptional({ format: 'uuid' })`
                : f.type === 'enum'
                  ? `  @ApiPropertyOptional({ enum: [...${f.enumConst}] })`
                  : '  @ApiPropertyOptional({ type: Boolean })',
              '  @IsOptional()',
              isId(f)
                ? '  @IsUUID()'
                : f.type === 'enum'
                  ? `  @IsIn(${f.enumConst})`
                  : [
                      "  @Transform(({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value))",
                      '  @IsBoolean()',
                    ],
              `  ${f.name}?: ${spec(f).ts};`,
              '',
            ])
            .slice(0, -1),
          '}',
        ]
      : `export class Filter${n.model}Dto extends ${base} {}`,
    sheets
      ? [
          '',
          "/** A file of the whole list: the list's filters, and which kind of file. */",
          `export class Export${n.model}Dto extends IntersectionType(`,
          `  OmitType(Filter${n.model}Dto, ['page', 'limit', 'skip'] as const),`,
          '  SheetFormatDto,',
          ') {}',
        ]
      : null,
  );
}

export function responseDto(n: Names, fields: Field[]): string {
  const hasOptional = fields.some((f) => f.optional);
  return lines(
    `import { ApiProperty${hasOptional ? ', ApiPropertyOptional' : ''} } from '@nestjs/swagger';`,
    enumImport(n, fields, '../', true),
    '',
    `export class ${n.model}ResponseDto {`,
    "  @ApiProperty({ format: 'uuid' }) id: string;",
    fields.map((f) => {
      const s = spec(f);
      const api = [s.api, f.optional ? 'nullable: true' : ''].filter(Boolean).join(', ');
      return `  @${f.optional ? 'ApiPropertyOptional' : 'ApiProperty'}(${api ? `{ ${api} }` : ''}) ${f.name}: ${tsType(f)};`;
    }),
    '  @ApiProperty() createdAt: Date;',
    '  @ApiProperty() updatedAt: Date;',
    '}',
    labelField(fields)
      ? [
          '',
          `/** A ${n.model} in a picker (\`GET /${n.kebab}/lookup\`). */`,
          `export class ${n.model}OptionDto {`,
          "  @ApiProperty({ format: 'uuid' }) id: string;",
          `  @ApiProperty({ description: 'Its ${labelField(fields)!.name}' }) label: string;`,
          '}',
        ]
      : null,
  );
}

// ── Service, controller, module ───────────────────────────────────────────────

/** What a deleted record is called in the trash: its name, or the day it was made. */
const titleOf = (label: Field | undefined): string =>
  !label
    ? 'before.createdAt.toISOString().slice(0, 10)'
    : label.optional
      ? `before.${label.name} ?? id`
      : `before.${label.name}`;

/**
 * The service. `audited`: the project has the activity log (src/modules/audit), and the service
 * records each create, update and delete there (its resource, the record before and after).
 * `trashed`: it has the trash (src/modules/trash), where what is deleted waits to be brought back.
 * `told`: it has the webhooks (src/modules/webhooks), and other systems may be told of each.
 */
export function service(
  n: Names,
  fields: Field[],
  refs: Ref[] = [],
  scoped = false,
  audited = false,
  sheets = false,
  trashed = false,
  told = false,
): string {
  const sf = singularFile(n);
  const label = labelField(fields);
  const org = orgParam(scoped);
  const a = orgArg(scoped);
  const check = (r: Ref, v: string) =>
    `    if (${v} && !(await this.repo.${relationName(r.field)}Exists(${a}${v})))\n      throw this.missing('${r.field.name}', '${r.model}');`;
  // An activity log entry: the resource, the record, what happened, in the organization.
  const record = (id: string, action: string, rows: string) =>
    `entityType: '${n.kebab}', entityId: ${id}, action: '${action}', ${rows}${scoped ? ', scopeId: organizationId' : ''}`;
  // Other systems are told which record, never what is in it: they read that by their own key.
  const tell = (action: string, id: string) =>
    `    await this.webhooks.happened('${n.kebab}', '${action}', { ${scoped ? 'scopeId: organizationId, ' : ''}data: { ${id === 'id' ? 'id' : `id: ${id}`} } });`;
  return lines(
    `import { ${refs.length ? 'HttpStatus, ' : ''}Inject, Injectable } from '@nestjs/common';`,
    `import type { ListQuery${label ? ', LookupQueryDto' : ''} } from '@rawasi/nest-common';`,
    `import { paginated } from '@rawasi/shared';`,
    `import { AppError, ERROR_CODES } from '../../common/error-codes';`,
    `import { isForeignKeyViolation } from '../../database/prisma-errors';`,
    `import type { Create${n.model}Dto } from './dto/create-${sf}.dto';`,
    `import type { ${sheets ? `Export${n.model}Dto, ` : ''}Filter${n.model}Dto } from './dto/filter-${sf}.dto';`,
    `import type { ${label ? `${n.model}OptionDto, ` : ''}${n.model}ResponseDto } from './dto/${sf}-response.dto';`,
    `import type { Update${n.model}Dto } from './dto/update-${sf}.dto';`,
    `import { ${n.constant}_REPOSITORY, type I${n.pascal}Repository } from './interfaces/${n.kebab}.repository.interface';`,
    `import type { I${n.pascal}Service } from './interfaces/${n.kebab}.service.interface';`,
    audited
      ? "import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';"
      : null,
    told
      ? "import { WEBHOOKS, type IWebhooks } from '../webhooks/interfaces/webhooks.interface';"
      : null,
    trashed ? "import { TRASH, type ITrash } from '../trash/interfaces/trash.interface';" : null,
    '',
    '@Injectable()',
    `export class ${n.pascal}Service implements I${n.pascal}Service {`,
    audited || trashed || told
      ? [
          '  constructor(',
          `    @Inject(${n.constant}_REPOSITORY) private readonly repo: I${n.pascal}Repository,`,
          audited ? '    @Inject(AUDIT) private readonly audit: IAuditTrail,' : null,
          trashed ? '    @Inject(TRASH) private readonly trash: ITrash,' : null,
          told ? '    @Inject(WEBHOOKS) private readonly webhooks: IWebhooks,' : null,
          '  ) {}',
        ]
      : `  constructor(@Inject(${n.constant}_REPOSITORY) private readonly repo: I${n.pascal}Repository) {}`,
    told
      ? [
          '',
          '  /** What other systems may be told of these records (the team picks, under webhooks). */',
          '  onModuleInit(): void {',
          `    this.webhooks.kind('${n.kebab}');`,
          '  }',
        ]
      : null,
    '',
    `  async list(${org}q: ListQuery<Filter${n.model}Dto>) {`,
    `    const { rows, total } = await this.repo.findPage(${a}{`,
    searchable(fields).length ? '      search: q.search,' : null,
    filterable(fields).map((f) => `      ${f.name}: q.${f.name},`),
    '      skip: (q.page - 1) * q.limit,',
    '      take: q.limit,',
    '    });',
    `    return paginated<${n.model}ResponseDto>(rows, total, q.page, q.limit);`,
    '  }',
    '',
    label
      ? [
          `  async lookup(${org}q: ListQuery<LookupQueryDto>) {`,
          `    const { rows, total } = await this.repo.lookup(${a}{`,
          '      search: q.search,',
          '      skip: (q.page - 1) * q.limit,',
          '      take: q.limit,',
          '      ids: q.includeIds ?? [],',
          '    });',
          `    return paginated<${n.model}OptionDto>(rows, total, q.page, q.limit);`,
          '  }',
          '',
        ]
      : null,
    sheets
      ? [
          `  exportRows(${org}${searchable(fields).length || filterable(fields).length ? '' : '_'}q: Omit<Export${n.model}Dto, 'format'>) {`,
          `    return this.repo.exportRows(${a}{`,
          searchable(fields).length ? '      search: q.search,' : null,
          filterable(fields).map((f) => `      ${f.name}: q.${f.name},`),
          '    });',
          '  }',
          '',
        ]
      : null,
    `  async get(${org}id: string): Promise<${n.model}ResponseDto> {`,
    `    const found = await this.repo.findById(${a}id);`,
    `    if (!found) throw AppError.notFound(ERROR_CODES.NOT_FOUND, '${n.title} record not found');`,
    '    return found;',
    '  }',
    '',
    `  async create(${org}dto: Create${n.model}Dto): Promise<${n.model}ResponseDto> {`,
    refs.map((r) => check(r, `dto.${r.field.name}`)),
    audited || told
      ? [
          `    const made = await this.repo.create(${a}dto);`,
          audited
            ? `    await this.audit.record({ ${record('made.id', 'created', 'after: { ...made }')} });`
            : null,
          told ? tell('created', 'made.id') : null,
          '    return made;',
        ]
      : `    return this.repo.create(${a}dto);`,
    '  }',
    '',
    `  async update(${org}id: string, dto: Update${n.model}Dto): Promise<${n.model}ResponseDto> {`,
    audited ? `    const before = await this.get(${a}id);` : `    await this.get(${a}id);`,
    refs.map((r) => check(r, `dto.${r.field.name}`)),
    audited || told
      ? [
          `    const after = await this.repo.update(${a}id, dto);`,
          audited
            ? `    await this.audit.record({ ${record('id', 'updated', 'before: { ...before }, after: { ...after }')} });`
            : null,
          told ? tell('updated', 'id') : null,
          '    return after;',
        ]
      : `    return this.repo.update(${a}id, dto);`,
    '  }',
    '',
    '  /** Refused while other records still point at it (their foreign keys restrict). */',
    `  async remove(${org}id: string): Promise<void> {`,
    audited || trashed
      ? `    const before = await this.get(${a}id);`
      : `    await this.get(${a}id);`,
    '    try {',
    trashed
      ? [
          '      await this.trash.remove(',
          `        { type: '${n.kebab}', model: '${n.model}', id, title: ${titleOf(label)}${scoped ? ', organizationId' : ''} },`,
          `        (tx) => this.repo.delete(${a}id, tx),`,
          '      );',
        ]
      : `      await this.repo.delete(${a}id);`,
    '    } catch (e) {',
    '      if (isForeignKeyViolation(e))',
    `        throw AppError.conflict(ERROR_CODES.CONFLICT, 'Other records still point at it: remove them first');`,
    '      throw e;',
    '    }',
    audited
      ? `    await this.audit.record({ ${record('id', 'deleted', 'before: { ...before }')} });`
      : null,
    told ? tell('deleted', 'id') : null,
    '  }',
    refs.length
      ? [
          '',
          '  private missing(field: string, what: string) {',
          '    return AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, `${what} not found`, { field });',
          '  }',
        ]
      : null,
    '}',
  );
}

export function controller(n: Names, fields: Field[] = [], scoped = false, sheets = false): string {
  const sf = singularFile(n);
  const t = n.title.toLowerCase();
  const label = labelField(fields);
  // The organization the request acts in (`x-organization-id`), checked by the access guard.
  const org = scoped ? '@OrganizationId() organizationId: string, ' : '';
  const a = orgArg(scoped);
  return lines(
    'import {',
    '  Body,',
    '  Controller,',
    '  Delete,',
    '  Get,',
    '  HttpCode,',
    '  HttpStatus,',
    '  Inject,',
    '  Param,',
    '  ParseUUIDPipe,',
    '  Patch,',
    '  Post,',
    '  Query,',
    "} from '@nestjs/common';",
    'import {',
    '  ApiCreatedResponse,',
    '  ApiNoContentResponse,',
    '  ApiNotFoundResponse,',
    '  ApiOkResponse,',
    '  ApiOperation,',
    '  ApiTags,',
    "} from '@nestjs/swagger';",
    sheets ? "import { Throttle } from '@nestjs/throttler';" : null,
    "import { RequirePermissions } from '@rawasi/nest-auth';",
    `import { ApiPaginatedResponse${label ? ', UuidLookupQueryDto' : ''} } from '@rawasi/nest-common';`,
    scoped ? "import { OrganizationId } from '@rawasi/nest-organizations';" : null,
    sheets ? "import type { Locale } from '@rawasi/shared';" : null,
    "import { PERMISSIONS } from '../../common/permissions';",
    sheets ? "import { RequestLocale } from '../../common/request-locale';" : null,
    `import { Create${n.model}Dto } from './dto/create-${sf}.dto';`,
    `import { ${sheets ? `Export${n.model}Dto, ` : ''}Filter${n.model}Dto } from './dto/filter-${sf}.dto';`,
    `import { ${label ? `${n.model}OptionDto, ` : ''}${n.model}ResponseDto } from './dto/${sf}-response.dto';`,
    `import { Update${n.model}Dto } from './dto/update-${sf}.dto';`,
    `import { ${n.constant}_SERVICE, type I${n.pascal}Service } from './interfaces/${n.kebab}.service.interface';`,
    sheets
      ? [
          "import { ApiSheetFile, EXPORT_RATE_LIMIT, sheetFile } from '../spreadsheets/sheet-file';",
          `import { ${n.constant}_SHEET } from './${n.kebab}.sheet';`,
        ]
      : null,
    '',
    `@ApiTags('${n.kebab}')`,
    `@Controller('${n.kebab}')`,
    `export class ${n.pascal}Controller {`,
    `  constructor(@Inject(${n.constant}_SERVICE) private readonly service: I${n.pascal}Service) {}`,
    '',
    '  @Get()',
    `  @RequirePermissions(PERMISSIONS.${n.camel}.view)`,
    `  @ApiOperation({ summary: 'List ${t}' })`,
    `  @ApiPaginatedResponse(${n.model}ResponseDto)`,
    `  list(${org}@Query() q: Filter${n.model}Dto) {`,
    `    return this.service.list(${a}q);`,
    '  }',
    '',
    label
      ? [
          "  @Get('lookup')",
          `  @RequirePermissions(PERMISSIONS.${n.camel}.view)`,
          `  @ApiOperation({ summary: 'Pick one of the ${t}: 15 per page, search, includeIds' })`,
          `  @ApiPaginatedResponse(${n.model}OptionDto)`,
          `  lookup(${org}@Query() q: UuidLookupQueryDto) {`,
          `    return this.service.lookup(${a}q);`,
          '  }',
          '',
        ]
      : null,
    sheets
      ? [
          "  @Get('export')",
          `  @RequirePermissions(PERMISSIONS.${n.camel}.view, PERMISSIONS.spreadsheets.export)`,
          '  @Throttle(EXPORT_RATE_LIMIT)',
          `  @ApiOperation({ summary: 'All of the ${t} as an Excel or CSV file, with the list’s filters' })`,
          '  @ApiSheetFile()',
          `  export(${org}@RequestLocale() locale: Locale, @Query() q: Export${n.model}Dto) {`,
          `    return sheetFile(${n.constant}_SHEET, this.service.exportRows(${a}q), { format: q.format, locale });`,
          '  }',
          '',
        ]
      : null,
    "  @Get(':id')",
    `  @RequirePermissions(PERMISSIONS.${n.camel}.view)`,
    `  @ApiOperation({ summary: 'One of the ${t}' })`,
    `  @ApiOkResponse({ type: ${n.model}ResponseDto })`,
    '  @ApiNotFoundResponse()',
    `  get(${org}@Param('id', ParseUUIDPipe) id: string) {`,
    `    return this.service.get(${a}id);`,
    '  }',
    '',
    '  @Post()',
    `  @RequirePermissions(PERMISSIONS.${n.camel}.create)`,
    `  @ApiOperation({ summary: 'Add to ${t}' })`,
    `  @ApiCreatedResponse({ type: ${n.model}ResponseDto })`,
    `  create(${org}@Body() dto: Create${n.model}Dto) {`,
    `    return this.service.create(${a}dto);`,
    '  }',
    '',
    "  @Patch(':id')",
    `  @RequirePermissions(PERMISSIONS.${n.camel}.update)`,
    `  @ApiOperation({ summary: 'Change one of the ${t}' })`,
    `  @ApiOkResponse({ type: ${n.model}ResponseDto })`,
    '  @ApiNotFoundResponse()',
    `  update(${org}@Param('id', ParseUUIDPipe) id: string, @Body() dto: Update${n.model}Dto) {`,
    `    return this.service.update(${a}id, dto);`,
    '  }',
    '',
    "  @Delete(':id')",
    '  @HttpCode(HttpStatus.NO_CONTENT)',
    `  @RequirePermissions(PERMISSIONS.${n.camel}.delete)`,
    `  @ApiOperation({ summary: 'Delete one of the ${t}' })`,
    '  @ApiNoContentResponse()',
    '  @ApiNotFoundResponse()',
    `  remove(${org}@Param('id', ParseUUIDPipe) id: string) {`,
    `    return this.service.remove(${a}id);`,
    '  }',
    '}',
  );
}

export function nestModule(n: Names, sheets = false): string {
  return lines(
    "import { Module } from '@nestjs/common';",
    sheets ? "import { sheetProvider } from '../spreadsheets/sheet';" : null,
    `import { ${n.constant}_REPOSITORY } from './interfaces/${n.kebab}.repository.interface';`,
    `import { ${n.constant}_SERVICE } from './interfaces/${n.kebab}.service.interface';`,
    `import { ${n.pascal}Controller } from './${n.kebab}.controller';`,
    `import { ${n.pascal}Repository } from './${n.kebab}.repository';`,
    `import { ${n.pascal}Service } from './${n.kebab}.service';`,
    sheets ? `import { ${n.constant}_SHEET } from './${n.kebab}.sheet';` : null,
    '',
    '@Module({',
    `  controllers: [${n.pascal}Controller],`,
    '  providers: [',
    `    { provide: ${n.constant}_REPOSITORY, useClass: ${n.pascal}Repository },`,
    `    { provide: ${n.constant}_SERVICE, useClass: ${n.pascal}Service },`,
    sheets
      ? [
          '    // Its records as CSV and Excel files: imports, exports and the template.',
          `    sheetProvider(${n.constant}_SHEET),`,
        ]
      : null,
    '  ],',
    `  exports: [${n.constant}_SERVICE],`,
    '})',
    `export class ${n.pascal}Module {}`,
  );
}

// ── Its records as files ──────────────────────────────────────────────────────

const quoted = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** `dueDate` → `Due date`, `on_hold` → `On hold`: a label until it is written in Arabic. */
export const humanize = (name: string) => {
  const words = name
    .replace(/Id$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * `<module>.sheet.ts`: the module's columns in CSV and Excel files. `labels` are the Arabic ones
 * (`number`, `status.draft`); those not given are in English until written.
 */
export function sheetFile(
  n: Names,
  fields: Field[],
  refs: Ref[] = [],
  labels: ReadonlyMap<string, string> = new Map(),
): string {
  const label = (key: string, name: string) =>
    `label: { ar: ${quoted(labels.get(key) ?? humanize(name))}, en: ${quoted(humanize(name))} }`;
  return lines(
    "import type { Sheet } from '../spreadsheets/sheet';",
    `import { Create${n.model}Dto } from './dto/create-${singularFile(n)}.dto';`,
    '',
    '/**',
    ` * ${n.title} as CSV and Excel files: their columns, in order, and what each is called. Imports`,
    ' * (modules/spreadsheets), `GET /export` and the template to fill in follow it: a field added to',
    ' * the module gets its line here too.',
    ' */',
    `export const ${n.constant}_SHEET: Sheet = {`,
    `  resource: '${n.kebab}',`,
    `  table: '${n.table}',`,
    `  dto: Create${n.model}Dto,`,
    '  columns: [',
    fields.map((f) => {
      const ref = refs.find((r) => r.field.name === f.name);
      return [
        '    {',
        `      name: '${f.name}',`,
        `      column: '${f.column}',`,
        `      kind: '${f.type}',`,
        `      ${label(f.name, f.name)},`,
        f.optional ? null : '      required: true,',
        f.type === 'enum'
          ? [
              `      enumType: '${f.enumName}',`,
              '      values: [',
              f.values!.map((v) => `        { value: '${v}', ${label(`${f.name}.${v}`, v)} },`),
              '      ],',
            ]
          : null,
        ref
          ? `      ref: { table: '${ref.table}', by: [${ref.known.map((k) => `'${k.column}'`).join(', ')}], scope: '${ref.scope === 'none' ? 'app' : ref.scope}' },`
          : null,
        '    },',
      ];
    }),
    '  ],',
    '};',
  );
}

// ── Tests ─────────────────────────────────────────────────────────────────────

const sampleObject = (fields: Field[], pick: 'sample' | 'other' = 'sample') =>
  `{ ${fields.map((f) => `${f.name}: ${spec(f)[pick]}`).join(', ')} }`;

export function serviceSpec(
  n: Names,
  fields: Field[],
  refs: Ref[] = [],
  scoped = false,
  audited = false,
  sheets = false,
  trashed = false,
  told = false,
): string {
  const firstRef = refs[0];
  // In a module kept per organization, every call names it, and the repository is asked in it.
  const o = scoped ? 'ORG, ' : '';
  const create = (v: string) =>
    // A datetime travels as a string in the sample but is a Date in the DTO.
    fields.some((f) => f.type === 'datetime')
      ? `service.create(${o}${v} as never)`
      : `service.create(${o}${v})`;
  return lines(
    "import { beforeEach, describe, expect, it, vi } from 'vitest';",
    "import { Prisma } from '../../../generated/prisma';",
    `import type { I${n.pascal}Repository, ${n.model}View } from '../interfaces/${n.kebab}.repository.interface';`,
    `import { ${n.pascal}Service } from '../${n.kebab}.service';`,
    audited
      ? "import type { IAuditTrail } from '../../audit/interfaces/audit-trail.interface';"
      : null,
    trashed ? "import { trashStub, TX } from '../../trash/tests/trash.stub';" : null,
    told ? "import type { IWebhooks } from '../../webhooks/interfaces/webhooks.interface';" : null,
    '',
    scoped ? "const ORG = 'org-1';" : null,
    // An enum's sample must stay its literal ('apartment'), not widen to string.
    `const sample = ${sampleObject(fields)}${enums(fields).length ? ' as const' : ''};`,
    `const view = (): ${n.model}View => ({`,
    "  id: 'id-1',",
    '  ...sample,',
    fields.some((f) => f.type === 'datetime')
      ? fields
          .filter((f) => f.type === 'datetime')
          .map((f) => `  ${f.name}: new Date(sample.${f.name}),`)
      : null,
    '  createdAt: new Date(0),',
    '  updatedAt: new Date(0),',
    '});',
    '',
    `describe('${n.pascal}Service', () => {`,
    `  let repo: { [K in keyof I${n.pascal}Repository]: ReturnType<typeof vi.fn> };`,
    `  let service: ${n.pascal}Service;`,
    audited ? '  let audit: { record: ReturnType<typeof vi.fn> };' : null,
    trashed ? '  let trash: ReturnType<typeof trashStub>;' : null,
    told
      ? '  let webhooks: { kind: ReturnType<typeof vi.fn>; happened: ReturnType<typeof vi.fn> };'
      : null,
    '',
    '  beforeEach(() => {',
    '    repo = {',
    '      findPage: vi.fn().mockResolvedValue({ rows: [view()], total: 41 }),',
    labelField(fields)
      ? "      lookup: vi.fn().mockResolvedValue({ rows: [{ id: 'id-1', label: 'One' }], total: 16 }),"
      : null,
    sheets ? "      exportRows: vi.fn().mockReturnValue('every row')," : null,
    '      findById: vi.fn().mockResolvedValue(view()),',
    '      create: vi.fn().mockResolvedValue(view()),',
    '      update: vi.fn().mockResolvedValue(view()),',
    '      delete: vi.fn(),',
    refs.map((r) => `      ${relationName(r.field)}Exists: vi.fn().mockResolvedValue(true),`),
    '    };',
    audited ? '    audit = { record: vi.fn() };' : null,
    trashed ? '    trash = trashStub();' : null,
    told ? '    webhooks = { kind: vi.fn(), happened: vi.fn() };' : null,
    audited || trashed || told
      ? [
          `    service = new ${n.pascal}Service(`,
          `      repo as unknown as I${n.pascal}Repository,`,
          audited ? '      audit as unknown as IAuditTrail,' : null,
          trashed ? '      trash,' : null,
          told ? '      webhooks as unknown as IWebhooks,' : null,
          '    );',
        ]
      : `    service = new ${n.pascal}Service(repo as unknown as I${n.pascal}Repository);`,
    '  });',
    '',
    "  it('pages the list', async () => {",
    `    const page = await service.list(${o}{ page: 3, limit: 20 });`,
    `    expect(repo.findPage).toHaveBeenCalledWith(${o}expect.objectContaining({ skip: 40, take: 20 }));`,
    '    expect(page.meta).toEqual({ total: 41, page: 3, limit: 20, totalPages: 3 });',
    '  });',
    '',
    labelField(fields)
      ? [
          "  it('serves the picker: 15 a page, the chosen first', async () => {",
          `    const page = await service.lookup(${o}{ page: 2, limit: 15, search: 'on', includeIds: ['id-1'] });`,
          `    expect(repo.lookup).toHaveBeenCalledWith(${o}{ search: 'on', skip: 15, take: 15, ids: ['id-1'] });`,
          '    expect(page.meta).toEqual({ total: 16, page: 2, limit: 15, totalPages: 2 });',
          '  });',
          '',
        ]
      : null,
    sheets
      ? [
          "  it('exports the whole list, not a page of it', () => {",
          `    expect(service.exportRows(${o}{})).toBe('every row');`,
          `    expect(repo.exportRows).toHaveBeenCalledWith(${o}expect.not.objectContaining({ take: expect.anything() as unknown }));`,
          '  });',
          '',
        ]
      : null,
    "  it('creates from the body', async () => {",
    `    await ${create('sample')};`,
    `    expect(repo.create).toHaveBeenCalledWith(${o}sample);`,
    '  });',
    '',
    "  it('changes only what exists', async () => {",
    `    await service.update(${o}'id-1', {});`,
    `    expect(repo.update).toHaveBeenCalledWith(${o}'id-1', {});`,
    '    repo.findById.mockResolvedValue(null);',
    `    await expect(service.update(${o}'nope', {})).rejects.toMatchObject({ status: 404 });`,
    '  });',
    '',
    "  it('404s an unknown id', async () => {",
    '    repo.findById.mockResolvedValue(null);',
    `    await expect(service.get(${o}'nope')).rejects.toMatchObject({ status: 404 });`,
    `    await expect(service.remove(${o}'nope')).rejects.toMatchObject({ status: 404 });`,
    scoped ? "    expect(repo.findById).toHaveBeenCalledWith(ORG, 'nope');" : null,
    '    expect(repo.delete).not.toHaveBeenCalled();',
    '  });',
    '',
    "  it('deletes', async () => {",
    `    await service.remove(${o}'id-1');`,
    `    expect(repo.delete).toHaveBeenCalledWith(${o}'id-1'${trashed ? ', TX' : ''});`,
    trashed ? `    expect(trash.kept).toMatchObject([{ type: '${n.kebab}', id: 'id-1' }]);` : null,
    '  });',
    '',
    "  it('refuses to delete what other records point at', async () => {",
    '    repo.delete.mockRejectedValue(',
    "      new Prisma.PrismaClientKnownRequestError('fk', { code: 'P2003', clientVersion: 'test' }),",
    '    );',
    `    await expect(service.remove(${o}'id-1')).rejects.toMatchObject({ status: 409 });`,
    '  });',
    audited
      ? [
          '',
          "  it('records each change in the activity log', async () => {",
          `    await ${create('sample')};`,
          '    expect(audit.record).toHaveBeenCalledWith(',
          `      expect.objectContaining({ entityType: '${n.kebab}', entityId: 'id-1', action: 'created'${scoped ? ', scopeId: ORG' : ''} }),`,
          '    );',
          `    await service.update(${o}'id-1', {});`,
          '    expect(audit.record).toHaveBeenLastCalledWith(',
          "      expect.objectContaining({ entityId: 'id-1', action: 'updated' }),",
          '    );',
          `    await service.remove(${o}'id-1');`,
          '    expect(audit.record).toHaveBeenLastCalledWith(',
          "      expect.objectContaining({ entityId: 'id-1', action: 'deleted' }),",
          '    );',
          '  });',
        ]
      : null,
    told
      ? [
          '',
          "  it('lets other systems be told of each change, by its id', async () => {",
          '    service.onModuleInit();',
          `    expect(webhooks.kind).toHaveBeenCalledWith('${n.kebab}');`,
          `    await ${create('sample')};`,
          `    await service.update(${o}'id-1', {});`,
          `    await service.remove(${o}'id-1');`,
          '    expect(webhooks.happened.mock.calls).toEqual(',
          "      ['created', 'updated', 'deleted'].map((action) => [",
          `        '${n.kebab}',`,
          '        action,',
          `        { ${scoped ? 'scopeId: ORG, ' : ''}data: { id: 'id-1' } },`,
          '      ]),',
          '    );',
          '  });',
        ]
      : null,
    firstRef
      ? [
          '',
          `  it('refuses a ${firstRef.field.name} that does not exist', async () => {`,
          `    repo.${relationName(firstRef.field)}Exists.mockResolvedValue(false);`,
          `    await expect(${create('sample')}).rejects.toMatchObject({ status: 400 });`,
          scoped
            ? `    expect(repo.${relationName(firstRef.field)}Exists).toHaveBeenCalledWith(ORG, sample.${firstRef.field.name});`
            : null,
          '    expect(repo.create).not.toHaveBeenCalled();',
          '  });',
        ]
      : null,
    '});',
  );
}

/** What an e2e spec makes before it runs: the records its module points at, made in the database. */
export interface E2eSetup {
  /** The lines making them (in the test organization, in a module kept per organization). */
  lines: string[];
  /** Per ref to another module, in order: the expression holding its record. */
  variables: string[];
  /**
   * In a module kept per organization: a record one of its refs must refuse, because it is the
   * other organization's (made by `lines`; `variable` holds it).
   */
  elsewhere?: { ref: Ref; lines: string[]; variable: string };
}

export function e2eSpec(
  n: Names,
  fields: Field[],
  refs: Ref[] = [],
  setup: E2eSetup = { lines: [], variables: [] },
  scoped = false,
  sheets = false,
): string {
  const firstRef = refs[0];
  // A reference (uuid) is a poor field to change in a test: once the project checks that it
  // exists, a made-up id is refused. Change a plain field when there is one.
  const first = fields.find((f) => !isId(f)) ?? fields[0]!;
  const search = searchable(fields).find((f) => f.type === 'string');
  const mobile = fields.find((f) => f.type === 'mobile');
  const [name] = nameFields(fields);
  // A ref to its own module is optional: records start without one, and a test links two.
  const self = refs.find((r) => r.self);
  const parents = refs.filter((r) => !r.self);
  const elsewhere = scoped ? setup.elsewhere : undefined;
  const url = `/api/v1/${n.kebab}`;
  // The people the tests act as: in the test organization, its owner and a member with the `view`
  // keys; the other organization's owner, for what one organization must never see of another.
  const made = [
    ...setup.lines,
    ...setup.variables,
    ...(elsewhere ? [...elsewhere.lines, elsewhere.variable] : []),
  ];
  const reset = made.some((l) => l.includes('reset.'))
    ? 'const reset = await resetDatabase(prisma);'
    : 'await resetDatabase(prisma);';
  const theirs = 'bearer(other, OTHER_ORGANIZATION_ID)';
  return lines(
    "import type { INestApplication } from '@nestjs/common';",
    sheets ? "import { JOB_QUEUE, type InlineJobQueue } from '@rawasi/nest-jobs';" : null,
    "import request from 'supertest';",
    "import type { App } from 'supertest/types';",
    "import { afterAll, beforeAll, describe, expect, it } from 'vitest';",
    "import { PrismaClient } from '../../src/generated/prisma';",
    scoped
      ? "import { bearer, createTestApp, OTHER_ORGANIZATION_ID, resetDatabase, tokenFor } from './harness';"
      : "import { bearer, createTestApp, resetDatabase, signIn } from './harness';",
    '',
    `const URL = '${url}';`,
    `const body = ${sampleObject(fields.filter((f) => f.name !== self?.field.name))};`,
    "const MISSING = '00000000-0000-4000-8000-000000000000';",
    '',
    'type Row = { id: string } & Record<string, unknown>;',
    'type Page = { data: Row[]; meta: { total: number } };',
    '',
    `describe('${n.kebab}', () => {`,
    '  const prisma = new PrismaClient();',
    '  let app: INestApplication<App>;',
    '  let admin: string;',
    '  let viewer: string;',
    scoped ? '  let other: string;' : null,
    elsewhere
      ? `  /** A record of the other organization, which ${elsewhere.ref.field.name} must refuse. */`
      : null,
    elsewhere ? '  let elsewhere: string;' : null,
    '  const http = () => request(app.getHttpServer());',
    '',
    '  beforeAll(async () => {',
    scoped ? `    ${reset}` : '    await resetDatabase(prisma);',
    '    app = await createTestApp();',
    scoped
      ? [
          "    admin = await tokenFor(app, prisma, 'admin@example.com');",
          "    viewer = await tokenFor(app, prisma, 'viewer@example.com');",
          "    other = await tokenFor(app, prisma, 'other@example.com');",
        ]
      : [
          "    admin = (await signIn(app, 'admin@example.com')).accessToken;",
          "    viewer = (await signIn(app, 'viewer@example.com')).accessToken;",
        ],
    setup.lines.length
      ? '    // The records this one points at, made directly in the database.'
      : null,
    setup.lines.map((l) => `    ${l}`),
    parents.map((r, i) => `    body.${r.field.name} = ${setup.variables[i]}.id;`),
    elsewhere?.lines.length
      ? `    // And one of the other organization, which ${elsewhere.ref.field.name} must refuse.`
      : null,
    elsewhere ? elsewhere.lines.map((l) => `    ${l}`) : null,
    elsewhere ? `    elsewhere = ${elsewhere.variable}.id;` : null,
    '  });',
    '  afterAll(async () => {',
    '    await app.close();',
    '    await prisma.$disconnect();',
    '  });',
    '',
    scoped
      ? [
          "  it('needs a token, an organization it belongs to, and the permission to change', async () => {",
          '    await http().get(URL).expect(401);',
          '    await http().get(URL).set(bearer(admin, null)).expect(400);',
          '    await http().get(URL).set(bearer(viewer, OTHER_ORGANIZATION_ID)).expect(403);',
          '    await http().post(URL).set(bearer(viewer)).send(body).expect(403);',
          '  });',
        ]
      : [
          "  it('needs a token, and the permission to change', async () => {",
          '    await http().get(URL).expect(401);',
          '    await http().post(URL).set(bearer(viewer)).send(body).expect(403);',
          '  });',
        ],
    '',
    firstRef
      ? [
          `  it('refuses a ${firstRef.field.name} that does not exist', async () => {`,
          `    const res = await http().post(URL).set(bearer(admin)).send({ ...body, ${firstRef.field.name}: MISSING }).expect(400);`,
          `    expect((res.body as { errors: { field: string }[] }).errors[0]!.field).toBe('${firstRef.field.name}');`,
          '  });',
          '',
        ]
      : null,
    elsewhere
      ? [
          `  it('refuses a ${elsewhere.ref.field.name} of another organization', async () => {`,
          `    const res = await http().post(URL).set(bearer(admin)).send({ ...body, ${elsewhere.ref.field.name}: elsewhere }).expect(400);`,
          `    expect((res.body as { errors: { field: string }[] }).errors[0]!.field).toBe('${elsewhere.ref.field.name}');`,
          '  });',
          '',
        ]
      : null,
    "  it('validates the body', async () => {",
    '    await http().post(URL).set(bearer(admin)).send({ ...body, notAField: 1 }).expect(400);',
    '  });',
    '',
    sheets
      ? [
          "  it('goes out as a file, and the file comes back in', async () => {",
          '    await http().post(URL).set(bearer(admin)).send(body).expect(201);',
          '    const file = await http().get(`${URL}/export?format=csv`).set(bearer(admin)).expect(200);',
          "    const IMPORTS = '/api/v1/spreadsheets/imports';",
          '    const made = (',
          '      await http()',
          '        .post(IMPORTS)',
          '        .set(bearer(admin))',
          `        .field({ resource: '${n.kebab}' })`,
          `        .attach('file', Buffer.from(file.text), '${n.kebab}.csv')`,
          '        .expect(201)',
          '    ).body as { id: string; columns: { field: string; column: number }[] };',
          `    expect(made.columns).toHaveLength(${fields.length});`,
          '    const jobs = app.get<InlineJobQueue>(JOB_QUEUE);',
          '    await http().put(`${IMPORTS}/${made.id}/columns`).set(bearer(admin)).send({ columns: made.columns }).expect(200);',
          '    await jobs.drain();',
          '    const checked = await http().get(`${IMPORTS}/${made.id}`).set(bearer(admin)).expect(200);',
          "    expect(checked.body).toMatchObject({ status: 'ready', validRows: 1, problems: [] });",
          '    await http().post(`${IMPORTS}/${made.id}/confirm`).set(bearer(admin)).expect(200);',
          '    await jobs.drain();',
          '    const page = (await http().get(URL).set(bearer(admin)).expect(200)).body as Page;',
          '    expect(page.data).toHaveLength(2);',
          `    expect(page.data[1]).toMatchObject(body);`,
          `    expect(page.data[0]).toMatchObject(body);`,
          '    // The list is not enough to take all of it away.',
          '    await http().get(`${URL}/export`).set(bearer(viewer)).expect(403);',
          `    await prisma.${n.modelCamel}.deleteMany();`,
          '  });',
          '',
        ]
      : null,
    "  it('creates, reads, lists, changes and deletes', async () => {",
    '    const created = (await http().post(URL).set(bearer(admin)).send(body).expect(201)).body as Row;',
    '    expect(created).toMatchObject(body);',
    '',
    '    await http().get(`${URL}/${created.id}`).set(bearer(viewer)).expect(200);',
    '    const page = (await http().get(URL).set(bearer(viewer)).expect(200)).body as Page;',
    '    expect(page.meta.total).toBe(1);',
    '',
    `    const changed = (await http().patch(\`\${URL}/\${created.id}\`).set(bearer(admin)).send({ ${first.name}: ${spec(first).other} }).expect(200)).body as Row;`,
    `    expect(changed.${first.name}).toEqual(${spec(first).other});`,
    '',
    '    await http().delete(`${URL}/${created.id}`).set(bearer(admin)).expect(204);',
    '    await http().get(`${URL}/${created.id}`).set(bearer(admin)).expect(404);',
    '  });',
    '',
    scoped
      ? [
          "  it('keeps each organization’s records to itself', async () => {",
          '    const made = (await http().post(URL).set(bearer(admin)).send(body).expect(201)).body as Row;',
          `    const page = (await http().get(URL).set(${theirs}).expect(200)).body as Page;`,
          '    expect(page.data.map((r) => r.id)).not.toContain(made.id);',
          `    await http().get(\`\${URL}/\${made.id}\`).set(${theirs}).expect(404);`,
          `    await http().patch(\`\${URL}/\${made.id}\`).set(${theirs}).send({}).expect(404);`,
          `    await http().delete(\`\${URL}/\${made.id}\`).set(${theirs}).expect(404);`,
          labelField(fields)
            ? [
                `    const picked = (await http().get(\`\${URL}/lookup?includeIds=\${made.id}\`).set(${theirs}).expect(200)).body as Page;`,
                '    expect(picked.data.map((r) => r.id)).not.toContain(made.id);',
              ]
            : null,
          '    await http().get(`${URL}/${made.id}`).set(bearer(admin)).expect(200);',
          '  });',
          '',
        ]
      : null,
    search
      ? [
          "  it('searches', async () => {",
          '    await http().post(URL).set(bearer(admin)).send(body).expect(201);',
          `    await http().post(URL).set(bearer(admin)).send({ ...body, ${search.name}: 'Zebra' }).expect(201);`,
          '    const found = (await http().get(`${URL}?search=zeb`).set(bearer(viewer)).expect(200)).body as Page;',
          `    expect(found.data.map((r) => r.${search.name})).toEqual(['Zebra']);`,
          '  });',
          '',
        ]
      : null,
    name
      ? [
          "  it('finds a name written in the other language', async () => {",
          `    const made = (await http().post(URL).set(bearer(admin)).send({ ...body, ${name.name}: 'خالد العتيبي' }).expect(201)).body as Row;`,
          "    const found = (await http().get(URL).query({ search: 'Khaled Alotaibi' }).set(bearer(viewer)).expect(200)).body as Page;",
          '    expect(found.data.map((r) => r.id)).toEqual([made.id]);',
          '  });',
          '',
        ]
      : null,
    mobile
      ? [
          "  it('stores a mobile as +966, refuses one that is not a mobile, and finds it by its digits', async () => {",
          `    const made = (await http().post(URL).set(bearer(admin)).send({ ...body, ${mobile.name}: '055 111 2223' }).expect(201)).body as Row;`,
          `    expect(made.${mobile.name}).toBe('+966551112223');`,
          `    const bad = await http().post(URL).set(bearer(admin)).send({ ...body, ${mobile.name}: '0112345678' }).expect(400);`,
          `    expect((bad.body as { errors: { field: string }[] }).errors[0]!.field).toBe('${mobile.name}');`,
          '    const found = (await http().get(`${URL}?search=0551112`).set(bearer(viewer)).expect(200)).body as Page;',
          `    expect(found.data.map((r) => r.${mobile.name})).toEqual(['+966551112223']);`,
          '  });',
          '',
        ]
      : null,
    self
      ? [
          `  it('links a record to another ${n.title.toLowerCase()} record, and keeps the one others point at', async () => {`,
          '    const parent = (await http().post(URL).set(bearer(admin)).send(body).expect(201)).body as Row;',
          `    const child = (await http().post(URL).set(bearer(admin)).send({ ...body, ${self.field.name}: parent.id }).expect(201)).body as Row;`,
          `    expect(child.${self.field.name}).toBe(parent.id);`,
          '    await http().delete(`${URL}/${parent.id}`).set(bearer(admin)).expect(409);',
          // The body points at nothing else here, so the refusal can only be this ref's.
          scoped && parents.length === 0
            ? [
                '    // Never to one of another organization.',
                `    await http().post(URL).set(${theirs}).send({ ...body, ${self.field.name}: parent.id }).expect(400);`,
              ]
            : null,
          '  });',
          '',
        ]
      : null,
    labelField(fields)
      ? [
          "  it('serves a picker: 15 a page, the chosen first, its label', async () => {",
          '    const made = (await http().post(URL).set(bearer(admin)).send(body).expect(201)).body as Row;',
          '    const res = (',
          '      await http().get(`${URL}/lookup?includeIds=${made.id}`).set(bearer(viewer)).expect(200)',
          '    ).body as { data: { id: string; label: string }[]; meta: { limit: number } };',
          '    expect(res.meta.limit).toBe(15);',
          `    expect(res.data[0]).toEqual({ id: made.id, label: body.${labelField(fields)!.name} });`,
          '    await http().get(`${URL}/lookup`).expect(401);',
          '  });',
          '',
        ]
      : null,
    "  it('404s an unknown id and 400s a bad one', async () => {",
    '    await http().get(`${URL}/${MISSING}`).set(bearer(admin)).expect(404);',
    '    await http().patch(`${URL}/${MISSING}`).set(bearer(admin)).send({}).expect(404);',
    '    await http().delete(`${URL}/${MISSING}`).set(bearer(admin)).expect(404);',
    '    await http().get(`${URL}/not-a-uuid`).set(bearer(admin)).expect(400);',
    '  });',
    '});',
  );
}

// ── Edits to the project's own files ──────────────────────────────────────────

/**
 * The module's resource in the catalog. With organizations its keys are each organization's;
 * without, they are the app's staff's (`platform`): their roles hold them.
 */
export function catalogEntry(n: Names, labelAr: string, scoped = true): string {
  return lines(
    '  {',
    `    resource: '${n.kebab}',`,
    `    label: { ar: '${labelAr.replace(/'/g, "\\'")}', en: '${n.title}' },`,
    '    actions: CRUD_ACTIONS,',
    scoped ? null : '    platform: CRUD_ACTIONS,',
    '  },',
  );
}

export function permissionsEntry(n: Names): string {
  return lines(
    `  ${n.camel}: {`,
    ...(['view', 'create', 'update', 'delete'] as const).map((a) => `    ${a}: '${n.kebab}:${a}',`),
    '  },',
  );
}
