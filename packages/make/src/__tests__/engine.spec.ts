import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mysqlSoundKey } from '@rawasi/arabic';
import { mysqlSearchKey } from '@rawasi/shared';
import { describe, expect, it } from 'vitest';
import {
  mysqlMigration,
  mysqlSchema,
  mysqlSearchColumn,
  mysqlSearchColumns,
  mysqlSearchSource,
  schemaEngine,
  STARTER_LENGTHS,
} from '../index';
import { parseModels } from '../schema';

const PRISMA = resolve(__dirname, '../../../../templates/monorepo/apps/api/prisma');

const datasource = (provider: string) =>
  `datasource db {\n  provider = "${provider}"\n  url      = env("DATABASE_URL")\n}\n`;
/** A schema of one model, `body` its lines. */
const schemaOf = (body: string, provider = 'postgresql') =>
  `${datasource(provider)}\nmodel Thing {\n${body}\n}\n`;
/** The model's lines after the move, their spaces made one. */
const moved = (body: string, lengths?: Record<string, number>) =>
  mysqlSchema(schemaOf(body), lengths)
    .split('model Thing {\n')[1]!
    .split('\n}')[0]!
    .split('\n')
    .map((l) => l.trim().replace(/\s+/g, ' '));

describe('schemaEngine', () => {
  it('is what the datasource says', () => {
    expect(schemaEngine(datasource('postgresql'))).toBe('postgresql');
    expect(schemaEngine(datasource('postgres'))).toBe('postgresql');
    expect(schemaEngine(`generator client {\n  provider = "x"\n}\n${datasource('mysql')}`)).toBe(
      'mysql',
    );
    expect(() => schemaEngine(datasource('mongodb'))).toThrow(/is for mongodb/);
  });
});

describe('mysqlSchema', () => {
  it('leaves the line a model opens with as it is, a field called `model` or not', () => {
    expect(mysqlSchema(schemaOf('  id    Int    @id\n  model String'))).toContain(
      'model Thing {\n',
    );
  });

  it('gives each field the type MySQL has for it', () => {
    expect(schemaEngine(mysqlSchema(schemaOf('  id Int @id')))).toBe('mysql');
    expect(
      moved(`  id        String    @id @default(uuid()) @db.Uuid
  key       String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  day       DateTime? @db.Date
  size      Int
  total     BigInt    @default(0)
  open      Boolean   @default(true)
  data      Json      @default("[]") @db.JsonB
  rate      Decimal   @db.Decimal(10, 2)
  ip        String?   @db.Inet
  code      String    @db.VarChar(12)
  owner     Person?   @relation(fields: [ownerId], references: [id])
  /// Free words.
  notes     String?`),
    ).toEqual([
      'id String @id @default(uuid()) @db.Char(36)',
      'key String @id @default(dbgenerated("(uuid())")) @db.Char(36)',
      'createdAt DateTime @default(now()) @map("created_at") @db.DateTime(3)',
      'day DateTime? @db.Date',
      'size Int',
      'total BigInt @default(0)',
      'open Boolean @default(true)',
      'data Json @default("[]")',
      'rate Decimal @db.Decimal(10, 2)',
      'ip String? @db.VarChar(45)',
      'code String @db.VarChar(12)',
      'owner Person? @relation(fields: [ownerId], references: [id])',
      '/// Free words.',
      'notes String? @db.LongText',
    ]);
  });

  it('gives a length to a text in a key, with a default or with a limit; the others have none', () => {
    expect(
      moved(
        `  id     String @id
  email  String @unique
  status String @default("open")
  name   String
  path   String @unique
  body   String @default("")
  about  String`,
        { 'Thing.name': 120, 'Thing.path': 500, 'Thing.body': 0 },
      ),
    ).toEqual([
      'id String @id @db.VarChar(255)',
      'email String @unique @db.VarChar(255)',
      'status String @default("open") @db.VarChar(255)',
      'name String @db.VarChar(120)',
      'path String @unique @db.VarChar(500)',
      // MySQL gives no default to a text without a length.
      'body String @db.LongText',
      'about String @db.LongText',
    ]);
  });

  it('shortens texts where an index of them all would be longer than MySQL makes', () => {
    const lines = moved(`  id Int    @id
  a  String
  b  String
  c  String
  d  String
  at DateTime

  @@index([a, b])
  @@index([b(sort: Desc), at])
  @@unique(fields: [a, b, c, d], name: "all")`);
    // Four in one index: 191 characters each. `b` alone would be 255; every index must be made.
    expect(lines.slice(1, 5)).toEqual(
      ['a', 'b', 'c', 'd'].map((f) => `${f} String @db.VarChar(191)`),
    );
    expect(() =>
      moved(
        '  id Int @id\n  a String @db.VarChar(500)\n  b String @db.VarChar(500)\n\n  @@index([a, b])',
      ),
    ).toThrow(/Thing: an index of a, b is longer than the 768 characters MySQL allows/);
  });

  it('keeps a search column plain: its migration makes the database keep it', () => {
    expect(
      moved(
        '  id Int @id\n  searchText String? @default(dbgenerated("rawasi_search_key(name)")) @map("search_text")\n  soundText String? @default(dbgenerated("rawasi_sound_key(name)")) @map("sound_text")',
      ).slice(1, 3),
    ).toEqual([
      'searchText String? @map("search_text") @db.LongText',
      'soundText String? @map("sound_text") @db.LongText',
    ]);
  });

  it('names everything only PostgreSQL has, at once', () => {
    expect(() =>
      moved(`  id    Int      @id
  tags  String[]
  seq   Int      @default(dbgenerated("nextval('x'::regclass)"))
  mask  String   @db.Bit(3)
  data  Json

  @@index([data], type: Gin)`),
    ).toThrow(
      `Not everything in the schema can move to MySQL:
  Thing.tags: String[] is a list only PostgreSQL has: make it Json @default("[]")
  Thing.seq: nextval('x'::regclass) is written for PostgreSQL
  Thing.mask: @db.Bit is a type only PostgreSQL has
  Thing: @@index([data], type: Gin) is an index only PostgreSQL has`,
    );
  });
});

describe('mysqlSearchSource', () => {
  it('writes what PostgreSQL prints the way MySQL says it', () => {
    expect(mysqlSearchSource('name')).toBe('`name`');
    expect(mysqlSearchSource(`((name || ' '::text) || email)`)).toBe(
      "CONCAT(`name`, ' ', `email`)",
    );
    expect(
      mysqlSearchSource(
        `(((COALESCE(number, ''::text) || ' '::text) || COALESCE((buyer ->> 'name'::text), ''::text)))`,
      ),
    ).toBe("CONCAT(COALESCE(`number`, ''), ' ', COALESCE(JSON_VALUE(`buyer`, '$.\"name\"'), ''))");
    expect(mysqlSearchSource(`(a || '\\ it''s'::text)`)).toBe("CONCAT(`a`, '\\\\ it''s')");
  });

  it('refuses what it does not know, never writes something else', () => {
    for (const other of ['lower(name)', 'name || ', '(name', 'a + b', "'x' ->> 'y'"])
      expect(() => mysqlSearchSource(other), other).toThrow(/not understood/);
  });
});

describe('mysqlMigration', () => {
  const schema = `${datasource('postgresql')}
model Person {
  searchText String? @default(dbgenerated("rawasi_search_key(((name || ' '::text) || email))")) @map("search_text")
  soundText  String? @default(dbgenerated("rawasi_sound_key(name)")) @map("sound_text")
  email      String  @id
  name       String  @unique
  pets       Pet[]

  @@map("people")
}

model Pet {
  id         Int    @id
  ownerEmail String @map("owner_email")
  owner      Person @relation(fields: [ownerEmail], references: [email])
  kind       String
  breedName  String @map("breed_name")
  breed      Breed  @relation(fields: [breedName], references: [name])

  @@index([kind])
  @@map("pets")
}

model Breed {
  name String @id
  pets Pet[]

  @@map("breeds")
}
`;

  it('keeps the search text in the database and compares keys that are not names exactly', () => {
    const written = mysqlMigration(
      `-- CreateTable
CREATE TABLE \`people\` (
    \`search_text\` LONGTEXT NULL,
    \`sound_text\` LONGTEXT NULL,
    \`email\` VARCHAR(255) NOT NULL,
    \`name\` VARCHAR(255) NOT NULL,

    UNIQUE INDEX \`people_name_key\`(\`name\`),
    PRIMARY KEY (\`email\`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE \`pets\` (
    \`id\` INTEGER NOT NULL,
    \`owner_email\` VARCHAR(255) NOT NULL,
    \`kind\` VARCHAR(255) NOT NULL,
    \`breed_name\` VARCHAR(255) NOT NULL,
    PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
`,
      schema,
    );
    const search = mysqlSearchColumn("CONCAT(`name`, ' ', `email`)");
    expect(search).toBe(
      `LONGTEXT GENERATED ALWAYS AS (${mysqlSearchKey("CONCAT(`name`, ' ', `email`)")}) STORED`,
    );
    const sound = mysqlSearchColumn('`name`', 'sound');
    expect(sound).toBe(`LONGTEXT GENERATED ALWAYS AS (${mysqlSoundKey('`name`')}) STORED`);
    expect(mysqlSearchColumns(schema)).toEqual(
      new Map([
        ['people.search_text', search],
        ['people.sound_text', sound],
      ]),
    );
    expect(written).toContain(`    \`search_text\` ${search},\n    \`sound_text\` ${sound},\n`);
    expect(written).toContain('    `email` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,\n');
    expect(written).toContain('    `name` VARCHAR(255) NOT NULL,\n');
    expect(written).toContain('    `kind` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,\n');
    // As what each points at: an email exactly, a breed's name as names are.
    expect(written).toContain('    `owner_email` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,\n');
    expect(written).toContain('    `breed_name` VARCHAR(255) NOT NULL,\n');
  });

  it('does it in a change to a table too', () => {
    expect(
      mysqlMigration(
        'ALTER TABLE `people` ADD COLUMN `search_text` LONGTEXT NULL,\n    MODIFY `email` VARCHAR(300) NOT NULL;\n\n-- CreateIndex\nCREATE INDEX `people_email_idx` ON `people`(`email`);\n',
        schema,
      ),
    ).toBe(
      `ALTER TABLE \`people\` ADD COLUMN \`search_text\` ${mysqlSearchColumn("CONCAT(`name`, ' ', `email`)")},\n    MODIFY \`email\` VARCHAR(300) COLLATE utf8mb4_bin NOT NULL;\n\n-- CreateIndex\nCREATE INDEX \`people_email_idx\` ON \`people\`(\`email\`);\n`,
    );
  });

  it('gives the records already there a new list’s default, which Prisma leaves out', () => {
    const lists = `${datasource('postgresql')}
model Pet {
  id    Int  @id
  tags  Json @default("[]")
  looks Json @default("{\\"colour\\":\\"it's red\\"}") @map("looks_like")
  owner Json

  @@map("pets")
}
`;
    const add = 'ALTER TABLE `pets` ADD COLUMN `tags` JSON NOT NULL';
    expect(
      mysqlMigration(
        `-- AlterTable\n${add},\n    ADD COLUMN \`looks_like\` JSON NOT NULL,\n    ADD COLUMN \`owner\` JSON NOT NULL;\n`,
        lists,
      ),
    ).toBe(
      `-- AlterTable\n${add},\n    ADD COLUMN \`looks_like\` JSON NOT NULL,\n    ADD COLUMN \`owner\` JSON NOT NULL;\nUPDATE \`pets\` SET \`tags\` = '[]', \`looks_like\` = '{"colour":"it''s red"}';\n`,
    );
    // A new table has no records.
    const made = '-- CreateTable\nCREATE TABLE `pets` (\n    `tags` JSON NOT NULL\n);\n';
    expect(mysqlMigration(made, lists)).toBe(made);
  });
});

describe('the starter’s MySQL side', () => {
  const source = readFileSync(resolve(PRISMA, 'schema.prisma'), 'utf8');
  /** A schema with its layout out of the way: `prisma format` lines the columns up. */
  const plain = (schema: string) =>
    schema
      .split('\n')
      .map((l) => l.trim().replace(/\s+/g, ' '))
      .filter(Boolean);

  it('is its PostgreSQL schema, converted (`pnpm starter:mysql` after a change)', () => {
    expect(plain(readFileSync(resolve(PRISMA, 'mysql/schema.prisma'), 'utf8'))).toEqual(
      plain(mysqlSchema(source)),
    );
  });

  it('knows only texts the starter has', () => {
    const texts = new Set(
      parseModels(source).flatMap((m) =>
        m.fields.filter((f) => f.type === 'String').map((f) => `${m.name}.${f.name}`),
      ),
    );
    expect(Object.keys(STARTER_LENGTHS).filter((name) => !texts.has(name))).toEqual([]);
  });
});
