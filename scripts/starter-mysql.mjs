// The starter's MySQL and MariaDB side (templates/monorepo/apps/api/prisma/mysql), kept from its
// PostgreSQL one: the schema converted by @rawasi/make, and what changed in it since the last commit
// as a migration with the name of the newest in prisma/migrations. create-rawasi puts these in
// place of the others for a project on MySQL.
//
// After `pnpm --filter @starter/api db:migrate --name <table>`: `pnpm starter:mysql`, then read what
// it wrote. Statements that move data are written by hand, there as in PostgreSQL's.
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { mysqlMigration, mysqlSchema, mysqlSearchColumns } from '../packages/make/dist/index.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const api = 'templates/monorepo/apps/api';
const say = (line) => process.stdout.write(`${line}\n`);

const prisma = (...args) =>
  execFileSync('pnpm', ['exec', 'prisma', ...args], {
    cwd: join(root, api),
    encoding: 'utf8',
    // Nothing is connected to: Prisma only wants an address of the right kind.
    env: { ...process.env, DATABASE_URL: 'mysql://none@127.0.0.1:1/none' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
/** A file as the last commit has it. */
const committed = (path) => {
  try {
    return execFileSync('git', ['show', `HEAD:${path}`], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return undefined;
  }
};
const migrationsOf = (dir) => readdirSync(join(root, api, dir)).filter((d) => /^\d/.test(d));

const source = readFileSync(join(root, api, 'prisma/schema.prisma'), 'utf8');
const stored = `${api}/prisma/mysql/schema.prisma`;
writeFileSync(join(root, stored), mysqlSchema(source));
prisma('format', '--schema', 'prisma/mysql/schema.prisma');
say(`wrote ${stored}`);

const before = committed(stored);
if (before === undefined) {
  say('It is not in the last commit yet: nothing to compare it with.');
  process.exit(0);
}
const old = join(mkdtempSync(join(tmpdir(), 'starter-mysql-')), 'schema.prisma');
writeFileSync(old, before);
let sql = prisma(
  ...['migrate', 'diff', '--script'],
  ...['--from-schema-datamodel', old],
  ...['--to-schema-datamodel', 'prisma/mysql/schema.prisma'],
);
sql = /^\s*(--.*\s*)?$/.test(sql) ? '' : mysqlMigration(sql, source);

const newest = migrationsOf('prisma/migrations').sort().at(-1);
const file = `${api}/prisma/mysql/migrations/${newest}/migration.sql`;

// A search column made of other fields is the same to Prisma: its last definition says.
const kept = new Map();
for (const name of migrationsOf('prisma/mysql/migrations').sort()) {
  if (name === newest && committed(file) === undefined) continue;
  const text = readFileSync(
    join(root, api, 'prisma/mysql/migrations', name, 'migration.sql'),
    'utf8',
  );
  for (const [, table, body] of text.matchAll(/^(?:CREATE|ALTER) TABLE `(\w+)`([\s\S]*?);$/gm))
    for (const [, column, definition] of body.matchAll(
      /`(\w+)` (LONGTEXT GENERATED.*? STORED),?$/gm,
    ))
      kept.set(`${table}.${column}`, definition);
}
for (const [name, definition] of mysqlSearchColumns(source)) {
  if (kept.get(name) === definition || sql.includes(definition)) continue;
  const [table, column] = name.split('.');
  sql += `${sql ? '\n' : ''}ALTER TABLE \`${table}\` MODIFY COLUMN \`${column}\` ${definition};\n`;
}

if (!sql) {
  say('Nothing changed for the database.');
  process.exit(0);
}
if (committed(file) !== undefined) {
  process.stderr.write(
    `The tables changed after ${newest}, which has its migration already: make the change's own first (pnpm --filter @starter/api db:migrate --name <table>).\n`,
  );
  process.exit(1);
}
if (!existsSync(join(root, api, 'prisma/mysql/migrations', newest)))
  mkdirSync(join(root, api, 'prisma/mysql/migrations', newest));
writeFileSync(join(root, file), sql.trim() + '\n');
say(`wrote ${file}`);
if (
  /^\s*(insert|update|delete)\b/im.test(
    readFileSync(join(root, api, 'prisma/migrations', newest, 'migration.sql'), 'utf8'),
  )
)
  say(`${newest} moves data too: write that part for MySQL by hand.`);
