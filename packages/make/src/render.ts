import type { Field } from './fields';
import type { Names } from './names';
import {
  enums,
  filterable,
  isId,
  labelField,
  relationName,
  searchable,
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
}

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

export function prismaModel(n: Names, fields: Field[], refs: Ref[] = []): string {
  // Aligned the way `prisma format` aligns: names, then types, then attributes.
  const width = Math.max(
    9,
    ...fields.map((f) => f.name.length),
    ...refs.map((r) => relationName(r.field).length),
  );
  const pad = (s: string) => s.padEnd(width);
  const type = (f: Field) => spec(f).prisma.split(' ')[0]! + (f.optional ? '?' : '');
  const relType = (r: Ref) => r.model + (r.field.optional ? '?' : '');
  const typeWidth = Math.max(
    8,
    ...fields.map((f) => type(f).length),
    ...refs.map((r) => relType(r).length),
  );
  const row = (f: Field) => {
    const attrs = spec(f).prisma.split(' ').slice(1);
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
    `  ${pad('id')} ${'String'.padEnd(typeWidth)} @id @default(uuid()) @db.Uuid`,
    fields.flatMap(row),
    `  ${pad('createdAt')} ${'DateTime'.padEnd(typeWidth)} @default(now()) @map("created_at") @db.Timestamptz(3)`,
    `  ${pad('updatedAt')} ${'DateTime'.padEnd(typeWidth)} @updatedAt @map("updated_at") @db.Timestamptz(3)`,
    // A model pointing at itself keeps the reverse list too.
    refs.filter((r) => r.self).map((r) => `  ${r.back} ${n.model}[] @relation("${r.relation}")`),
    '',
    `  @@index([createdAt])`,
    fields.filter(isId).map((f) => `  @@index([${f.name}])`),
    `  @@map("${n.table}")`,
    '}',
    enums(fields).map((f) => ['', `enum ${f.enumName} {`, f.values!.map((v) => `  ${v}`), '}']),
  );
}

export function migrationSql(n: Names, fields: Field[], refs: Ref[] = []): string {
  const cols = [
    `    "id" UUID NOT NULL,`,
    ...fields.map((f) => `    "${f.column}" ${spec(f).sql}${f.optional ? '' : ' NOT NULL'},`),
    `    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,`,
    `    "updated_at" TIMESTAMPTZ(3) NOT NULL,`,
  ];
  const indexes = ['created_at', ...fields.filter(isId).map((f) => f.column)].map(
    (c) => `CREATE INDEX "${n.table}_${c}_idx" ON "${n.table}"("${c}");`,
  );
  return lines(
    `-- One table: ${n.table}`,
    enums(fields).map(
      (f) => `CREATE TYPE "${f.enumName}" AS ENUM (${f.values!.map((v) => `'${v}'`).join(', ')});`,
    ),
    enums(fields).length ? '' : null,
    `CREATE TABLE "${n.table}" (`,
    cols,
    '',
    `    CONSTRAINT "${n.table}_pkey" PRIMARY KEY ("id")`,
    ');',
    '',
    indexes,
    refs.length ? '' : null,
    refs.map(
      (r) =>
        `ALTER TABLE "${n.table}" ADD CONSTRAINT "${n.table}_${r.field.column}_fkey" FOREIGN KEY ("${r.field.column}") REFERENCES "${r.table}"("id") ON DELETE RESTRICT ON UPDATE CASCADE;`,
    ),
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

export function repositoryInterface(n: Names, fields: Field[], refs: Ref[] = []): string {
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
    `export interface I${n.pascal}Repository {`,
    `  findPage(q: ${n.model}Filter, db?: Db): Promise<{ rows: ${n.model}View[]; total: number }>;`,
    labelField(fields)
      ? [
          "  /** A picker's rows, the `ids` given first. */",
          '  lookup(',
          '    q: { search?: string; skip: number; take: number; ids: string[] },',
          '    db?: Db,',
          `  ): Promise<{ rows: ${n.model}Option[]; total: number }>;`,
        ]
      : null,
    `  findById(id: string, db?: Db): Promise<${n.model}View | null>;`,
    `  create(data: ${n.model}Data, db?: Db): Promise<${n.model}View>;`,
    `  update(id: string, data: Partial<${n.model}Data>, db?: Db): Promise<${n.model}View>;`,
    '  delete(id: string, db?: Db): Promise<void>;',
    refs.map((r) => `  ${relationName(r.field)}Exists(id: string, db?: Db): Promise<boolean>;`),
    '}',
  );
}

export function serviceInterface(n: Names, fields: Field[] = []): string {
  const label = labelField(fields);
  return lines(
    `import type { ListQuery${label ? ', LookupQueryDto' : ''} } from '@rawasi/nest-common';`,
    `import type { Paginated } from '@rawasi/shared';`,
    `import type { Create${n.model}Dto } from '../dto/create-${singularFile(n)}.dto';`,
    `import type { Filter${n.model}Dto } from '../dto/filter-${singularFile(n)}.dto';`,
    `import type { ${label ? `${n.model}OptionDto, ` : ''}${n.model}ResponseDto } from '../dto/${singularFile(n)}-response.dto';`,
    `import type { Update${n.model}Dto } from '../dto/update-${singularFile(n)}.dto';`,
    '',
    `export const ${n.constant}_SERVICE = Symbol('${n.constant}_SERVICE');`,
    '',
    `export interface I${n.pascal}Service {`,
    // A plain object works too, so a job can call list() without building the DTO.
    `  list(q: ListQuery<Filter${n.model}Dto>): Promise<Paginated<${n.model}ResponseDto>>;`,
    label
      ? `  lookup(q: ListQuery<LookupQueryDto>): Promise<Paginated<${n.model}OptionDto>>;`
      : null,
    `  get(id: string): Promise<${n.model}ResponseDto>;`,
    `  create(dto: Create${n.model}Dto): Promise<${n.model}ResponseDto>;`,
    `  update(id: string, dto: Update${n.model}Dto): Promise<${n.model}ResponseDto>;`,
    '  remove(id: string): Promise<void>;',
    '}',
  );
}

/** `invoice-item`: the kebab singular, for DTO file names. */
export const singularFile = (n: Names) =>
  n.model.replace(/[A-Z]/g, (c, i: number) => (i ? '-' : '') + c.toLowerCase());

// ── Repository ────────────────────────────────────────────────────────────────

export function repository(n: Names, fields: Field[], refs: Ref[] = []): string {
  const search = searchable(fields);
  const mobiles = search.filter((f) => f.type === 'mobile');
  const filters = filterable(fields);
  const label = labelField(fields);
  return lines(
    `import { Injectable } from '@nestjs/common';`,
    mobiles.length ? `import { mobileSearchDigits } from '@rawasi/shared';` : null,
    `import type { Prisma } from '../../generated/prisma';`,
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
    `const toCreate = (d: ${n.model}Data): Prisma.${n.model}UncheckedCreateInput => ({`,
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
          search.map((f) =>
            f.type === 'mobile'
              ? `      ...(digits ? [{ ${f.name}: { contains: digits } }] : []),`
              : `      { ${f.name}: { contains: search, mode: 'insensitive' } },`,
          ),
          '    ],',
          '  };',
          '};',
          '',
        ]
      : null,
    '@Injectable()',
    `export class ${n.pascal}Repository implements I${n.pascal}Repository {`,
    '  constructor(private readonly prisma: PrismaService) {}',
    '',
    `  async findPage(q: ${n.model}Filter, db: Db = this.prisma) {`,
    `    const where: Prisma.${n.model}WhereInput = {`,
    search.length ? '      ...searchWhere(q.search),' : null,
    filters.map((f) => `      ...(q.${f.name} !== undefined ? { ${f.name}: q.${f.name} } : {}),`),
    '    };',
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
          '    q: { search?: string; skip: number; take: number; ids: string[] },',
          '    db: Db = this.prisma,',
          '  ) {',
          `    const select = { id: true, ${label.name}: true } as const;`,
          '    const where = searchWhere(q.search);',
          '    const [rows, total, pinned] = await Promise.all([',
          `      db.${n.modelCamel}.findMany({`,
          '        where,',
          '        select,',
          `        orderBy: [{ ${label.name}: 'asc' }, { id: 'asc' }],`,
          '        skip: q.skip,',
          '        take: q.take,',
          '      }),',
          `      db.${n.modelCamel}.count({ where }),`,
          '      q.skip === 0 && q.ids.length > 0',
          `        ? db.${n.modelCamel}.findMany({ where: { id: { in: q.ids } }, select })`,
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
    '  async findById(id: string, db: Db = this.prisma) {',
    `    const row = await db.${n.modelCamel}.findUnique({ where: { id } });`,
    '    return row ? toView(row) : null;',
    '  }',
    '',
    `  async create(data: ${n.model}Data, db: Db = this.prisma) {`,
    `    return toView(await db.${n.modelCamel}.create({ data: toCreate(data) }));`,
    '  }',
    '',
    `  async update(id: string, data: Partial<${n.model}Data>, db: Db = this.prisma) {`,
    `    return toView(await db.${n.modelCamel}.update({ where: { id }, data: toUpdate(data) }));`,
    '  }',
    '',
    '  async delete(id: string, db: Db = this.prisma) {',
    `    await db.${n.modelCamel}.delete({ where: { id } });`,
    '  }',
    refs.map((r) => [
      '',
      `  async ${relationName(r.field)}Exists(id: string, db: Db = this.prisma) {`,
      `    return (await db.${r.modelCamel}.count({ where: { id } })) > 0;`,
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
    `export class Update${n.model}Dto extends PartialType(Create${n.model}Dto) {}`,
  );
}

export function filterDto(n: Names, fields: Field[]): string {
  const base = searchable(fields).length ? 'SearchPaginationQueryDto' : 'PaginationQueryDto';
  const filters = filterable(fields);
  const v = new Set(['IsOptional']);
  if (filters.some((f) => isId(f))) v.add('IsUUID');
  if (filters.some((f) => f.type === 'boolean')) v.add('IsBoolean');
  if (filters.some((f) => f.type === 'enum')) v.add('IsIn');
  return lines(
    filters.length ? `import { ApiPropertyOptional } from '@nestjs/swagger';` : null,
    filters.some((f) => f.type === 'boolean')
      ? `import { Transform } from 'class-transformer';`
      : null,
    filters.length ? `import { ${[...v].sort().join(', ')} } from 'class-validator';` : null,
    `import { ${base} } from '@rawasi/nest-common';`,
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

export function service(n: Names, fields: Field[], refs: Ref[] = []): string {
  const sf = singularFile(n);
  const label = labelField(fields);
  const check = (r: Ref, v: string) =>
    `    if (${v} && !(await this.repo.${relationName(r.field)}Exists(${v})))\n      throw this.missing('${r.field.name}', '${r.model}');`;
  return lines(
    `import { ${refs.length ? 'HttpStatus, ' : ''}Inject, Injectable } from '@nestjs/common';`,
    `import type { ListQuery${label ? ', LookupQueryDto' : ''} } from '@rawasi/nest-common';`,
    `import { paginated } from '@rawasi/shared';`,
    `import { AppError, ERROR_CODES } from '../../common/error-codes';`,
    `import { isForeignKeyViolation } from '../../database/prisma-errors';`,
    `import type { Create${n.model}Dto } from './dto/create-${sf}.dto';`,
    `import type { Filter${n.model}Dto } from './dto/filter-${sf}.dto';`,
    `import type { ${label ? `${n.model}OptionDto, ` : ''}${n.model}ResponseDto } from './dto/${sf}-response.dto';`,
    `import type { Update${n.model}Dto } from './dto/update-${sf}.dto';`,
    `import { ${n.constant}_REPOSITORY, type I${n.pascal}Repository } from './interfaces/${n.kebab}.repository.interface';`,
    `import type { I${n.pascal}Service } from './interfaces/${n.kebab}.service.interface';`,
    '',
    '@Injectable()',
    `export class ${n.pascal}Service implements I${n.pascal}Service {`,
    `  constructor(@Inject(${n.constant}_REPOSITORY) private readonly repo: I${n.pascal}Repository) {}`,
    '',
    `  async list(q: ListQuery<Filter${n.model}Dto>) {`,
    '    const { rows, total } = await this.repo.findPage({',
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
          '  async lookup(q: ListQuery<LookupQueryDto>) {',
          '    const { rows, total } = await this.repo.lookup({',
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
    `  async get(id: string): Promise<${n.model}ResponseDto> {`,
    '    const found = await this.repo.findById(id);',
    `    if (!found) throw AppError.notFound(ERROR_CODES.NOT_FOUND, '${n.title} record not found');`,
    '    return found;',
    '  }',
    '',
    `  async create(dto: Create${n.model}Dto): Promise<${n.model}ResponseDto> {`,
    refs.map((r) => check(r, `dto.${r.field.name}`)),
    '    return this.repo.create(dto);',
    '  }',
    '',
    `  async update(id: string, dto: Update${n.model}Dto): Promise<${n.model}ResponseDto> {`,
    '    await this.get(id);',
    refs.map((r) => check(r, `dto.${r.field.name}`)),
    '    return this.repo.update(id, dto);',
    '  }',
    '',
    '  /** Refused while other records still point at it (their foreign keys restrict). */',
    '  async remove(id: string): Promise<void> {',
    '    await this.get(id);',
    '    try {',
    '      await this.repo.delete(id);',
    '    } catch (e) {',
    '      if (isForeignKeyViolation(e))',
    `        throw AppError.conflict(ERROR_CODES.CONFLICT, 'Other records still point at it: remove them first');`,
    '      throw e;',
    '    }',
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

export function controller(n: Names, fields: Field[] = []): string {
  const sf = singularFile(n);
  const t = n.title.toLowerCase();
  const label = labelField(fields);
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
    "import { RequirePermissions } from '@rawasi/nest-auth';",
    `import { ApiPaginatedResponse${label ? ', LookupQueryDto' : ''} } from '@rawasi/nest-common';`,
    "import { PERMISSIONS } from '../../common/permissions';",
    `import { Create${n.model}Dto } from './dto/create-${sf}.dto';`,
    `import { Filter${n.model}Dto } from './dto/filter-${sf}.dto';`,
    `import { ${label ? `${n.model}OptionDto, ` : ''}${n.model}ResponseDto } from './dto/${sf}-response.dto';`,
    `import { Update${n.model}Dto } from './dto/update-${sf}.dto';`,
    `import { ${n.constant}_SERVICE, type I${n.pascal}Service } from './interfaces/${n.kebab}.service.interface';`,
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
    `  list(@Query() q: Filter${n.model}Dto) {`,
    '    return this.service.list(q);',
    '  }',
    '',
    label
      ? [
          "  @Get('lookup')",
          `  @RequirePermissions(PERMISSIONS.${n.camel}.view)`,
          `  @ApiOperation({ summary: 'Pick one of the ${t}: 15 per page, search, includeIds' })`,
          `  @ApiPaginatedResponse(${n.model}OptionDto)`,
          '  lookup(@Query() q: LookupQueryDto) {',
          '    return this.service.lookup(q);',
          '  }',
          '',
        ]
      : null,
    "  @Get(':id')",
    `  @RequirePermissions(PERMISSIONS.${n.camel}.view)`,
    `  @ApiOperation({ summary: 'One of the ${t}' })`,
    `  @ApiOkResponse({ type: ${n.model}ResponseDto })`,
    '  @ApiNotFoundResponse()',
    "  get(@Param('id', ParseUUIDPipe) id: string) {",
    '    return this.service.get(id);',
    '  }',
    '',
    '  @Post()',
    `  @RequirePermissions(PERMISSIONS.${n.camel}.create)`,
    `  @ApiOperation({ summary: 'Add to ${t}' })`,
    `  @ApiCreatedResponse({ type: ${n.model}ResponseDto })`,
    `  create(@Body() dto: Create${n.model}Dto) {`,
    '    return this.service.create(dto);',
    '  }',
    '',
    "  @Patch(':id')",
    `  @RequirePermissions(PERMISSIONS.${n.camel}.update)`,
    `  @ApiOperation({ summary: 'Change one of the ${t}' })`,
    `  @ApiOkResponse({ type: ${n.model}ResponseDto })`,
    '  @ApiNotFoundResponse()',
    `  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: Update${n.model}Dto) {`,
    '    return this.service.update(id, dto);',
    '  }',
    '',
    "  @Delete(':id')",
    '  @HttpCode(HttpStatus.NO_CONTENT)',
    `  @RequirePermissions(PERMISSIONS.${n.camel}.delete)`,
    `  @ApiOperation({ summary: 'Delete one of the ${t}' })`,
    '  @ApiNoContentResponse()',
    '  @ApiNotFoundResponse()',
    "  remove(@Param('id', ParseUUIDPipe) id: string) {",
    '    return this.service.remove(id);',
    '  }',
    '}',
  );
}

export function nestModule(n: Names): string {
  return lines(
    "import { Module } from '@nestjs/common';",
    `import { ${n.constant}_REPOSITORY } from './interfaces/${n.kebab}.repository.interface';`,
    `import { ${n.constant}_SERVICE } from './interfaces/${n.kebab}.service.interface';`,
    `import { ${n.pascal}Controller } from './${n.kebab}.controller';`,
    `import { ${n.pascal}Repository } from './${n.kebab}.repository';`,
    `import { ${n.pascal}Service } from './${n.kebab}.service';`,
    '',
    '@Module({',
    `  controllers: [${n.pascal}Controller],`,
    '  providers: [',
    `    { provide: ${n.constant}_REPOSITORY, useClass: ${n.pascal}Repository },`,
    `    { provide: ${n.constant}_SERVICE, useClass: ${n.pascal}Service },`,
    '  ],',
    `  exports: [${n.constant}_SERVICE],`,
    '})',
    `export class ${n.pascal}Module {}`,
  );
}

// ── Tests ─────────────────────────────────────────────────────────────────────

const sampleObject = (fields: Field[], pick: 'sample' | 'other' = 'sample') =>
  `{ ${fields.map((f) => `${f.name}: ${spec(f)[pick]}`).join(', ')} }`;

export function serviceSpec(n: Names, fields: Field[], refs: Ref[] = []): string {
  const firstRef = refs[0];
  return lines(
    "import { beforeEach, describe, expect, it, vi } from 'vitest';",
    "import { Prisma } from '../../../generated/prisma';",
    `import type { I${n.pascal}Repository, ${n.model}View } from '../interfaces/${n.kebab}.repository.interface';`,
    `import { ${n.pascal}Service } from '../${n.kebab}.service';`,
    '',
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
    '',
    '  beforeEach(() => {',
    '    repo = {',
    '      findPage: vi.fn().mockResolvedValue({ rows: [view()], total: 41 }),',
    labelField(fields)
      ? "      lookup: vi.fn().mockResolvedValue({ rows: [{ id: 'id-1', label: 'One' }], total: 16 }),"
      : null,
    '      findById: vi.fn().mockResolvedValue(view()),',
    '      create: vi.fn().mockResolvedValue(view()),',
    '      update: vi.fn().mockResolvedValue(view()),',
    '      delete: vi.fn(),',
    refs.map((r) => `      ${relationName(r.field)}Exists: vi.fn().mockResolvedValue(true),`),
    '    };',
    `    service = new ${n.pascal}Service(repo as unknown as I${n.pascal}Repository);`,
    '  });',
    '',
    "  it('pages the list', async () => {",
    '    const page = await service.list({ page: 3, limit: 20 });',
    '    expect(repo.findPage).toHaveBeenCalledWith(expect.objectContaining({ skip: 40, take: 20 }));',
    '    expect(page.meta).toEqual({ total: 41, page: 3, limit: 20, totalPages: 3 });',
    '  });',
    '',
    labelField(fields)
      ? [
          "  it('serves the picker: 15 a page, the chosen first', async () => {",
          "    const page = await service.lookup({ page: 2, limit: 15, search: 'on', includeIds: ['id-1'] });",
          "    expect(repo.lookup).toHaveBeenCalledWith({ search: 'on', skip: 15, take: 15, ids: ['id-1'] });",
          '    expect(page.meta).toEqual({ total: 16, page: 2, limit: 15, totalPages: 2 });',
          '  });',
          '',
        ]
      : null,
    "  it('creates from the body', async () => {",
    // A datetime travels as a string in the sample but is a Date in the DTO.
    fields.some((f) => f.type === 'datetime')
      ? '    await service.create(sample as never);'
      : '    await service.create(sample);',
    '    expect(repo.create).toHaveBeenCalledWith(sample);',
    '  });',
    '',
    "  it('changes only what exists', async () => {",
    "    await service.update('id-1', {});",
    "    expect(repo.update).toHaveBeenCalledWith('id-1', {});",
    '    repo.findById.mockResolvedValue(null);',
    "    await expect(service.update('nope', {})).rejects.toMatchObject({ status: 404 });",
    '  });',
    '',
    "  it('404s an unknown id', async () => {",
    '    repo.findById.mockResolvedValue(null);',
    "    await expect(service.get('nope')).rejects.toMatchObject({ status: 404 });",
    "    await expect(service.remove('nope')).rejects.toMatchObject({ status: 404 });",
    '    expect(repo.delete).not.toHaveBeenCalled();',
    '  });',
    '',
    "  it('deletes', async () => {",
    "    await service.remove('id-1');",
    "    expect(repo.delete).toHaveBeenCalledWith('id-1');",
    '  });',
    '',
    "  it('refuses to delete what other records point at', async () => {",
    '    repo.delete.mockRejectedValue(',
    "      new Prisma.PrismaClientKnownRequestError('fk', { code: 'P2003', clientVersion: 'test' }),",
    '    );',
    "    await expect(service.remove('id-1')).rejects.toMatchObject({ status: 409 });",
    '  });',
    firstRef
      ? [
          '',
          `  it('refuses a ${firstRef.field.name} that does not exist', async () => {`,
          `    repo.${relationName(firstRef.field)}Exists.mockResolvedValue(false);`,
          fields.some((f) => f.type === 'datetime')
            ? '    await expect(service.create(sample as never)).rejects.toMatchObject({ status: 400 });'
            : '    await expect(service.create(sample)).rejects.toMatchObject({ status: 400 });',
          '    expect(repo.create).not.toHaveBeenCalled();',
          '  });',
        ]
      : null,
    '});',
  );
}

export function e2eSpec(
  n: Names,
  fields: Field[],
  refs: Ref[] = [],
  setup: { lines: string[]; variables: string[] } = { lines: [], variables: [] },
): string {
  const firstRef = refs[0];
  // A reference (uuid) is a poor field to change in a test: once the project checks that it
  // exists, a made-up id is refused. Change a plain field when there is one.
  const first = fields.find((f) => !isId(f)) ?? fields[0]!;
  const search = searchable(fields).find((f) => f.type === 'string');
  const mobile = fields.find((f) => f.type === 'mobile');
  // A ref to its own module is optional: records start without one, and a test links two.
  const self = refs.find((r) => r.self);
  const parents = refs.filter((r) => !r.self);
  const url = `/api/v1/${n.kebab}`;
  return lines(
    "import type { INestApplication } from '@nestjs/common';",
    "import request from 'supertest';",
    "import type { App } from 'supertest/types';",
    "import { afterAll, beforeAll, describe, expect, it } from 'vitest';",
    "import { PrismaClient } from '../../src/generated/prisma';",
    "import { bearer, createTestApp, resetDatabase, signIn } from './harness';",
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
    '  const http = () => request(app.getHttpServer());',
    '',
    '  beforeAll(async () => {',
    '    await resetDatabase(prisma);',
    '    app = await createTestApp();',
    "    admin = (await signIn(app, 'admin@example.com')).accessToken;",
    "    viewer = (await signIn(app, 'viewer@example.com')).accessToken;",
    setup.lines.length
      ? '    // The records this one points at, made directly in the database.'
      : null,
    setup.lines.map((l) => `    ${l}`),
    parents.map((r, i) => `    body.${r.field.name} = ${setup.variables[i]}.id;`),
    '  });',
    '  afterAll(async () => {',
    '    await app.close();',
    '    await prisma.$disconnect();',
    '  });',
    '',
    "  it('needs a token, and the permission to change', async () => {",
    '    await http().get(URL).expect(401);',
    '    await http().post(URL).set(bearer(viewer)).send(body).expect(403);',
    '  });',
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
    "  it('validates the body', async () => {",
    '    await http().post(URL).set(bearer(admin)).send({ ...body, notAField: 1 }).expect(400);',
    '  });',
    '',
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

export function catalogEntry(n: Names, labelAr: string): string {
  return lines(
    '  {',
    `    resource: '${n.kebab}',`,
    `    label: { ar: '${labelAr.replace(/'/g, "\\'")}', en: '${n.title}' },`,
    '    actions: CRUD_ACTIONS,',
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
