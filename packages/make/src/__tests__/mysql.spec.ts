import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prismaReadOnly } from '../dev-mcp';
import { makeModule, removeModule } from '../index';
import { emptyOf, everyFactory, filled } from './filled';

/**
 * Modules made in a project on MySQL (a copy of the starter with its prisma/mysql in place, as
 * create-rawasi leaves it): every field type, refs, enums, then one taken back out. It must
 * compile; with MAKE_TEST_MYSQL_URL or MAKE_TEST_MARIADB_URL (an empty database each) its
 * migrations run there, say what the schema says, take the seed and the made-up rows of every
 * table, and the modules pass their e2e specs.
 */
const STARTER = resolve(__dirname, '../../../../templates/monorepo/apps/api');
const SERVERS = [
  { name: 'MySQL', url: process.env.MAKE_TEST_MYSQL_URL },
  { name: 'MariaDB', url: process.env.MAKE_TEST_MARIADB_URL },
];
const MODULES: [string, string][] = [
  [
    'invoice-items',
    'number:string notes:text? quantity:int amount:money dueDate:date paidAt:datetime? isPaid:boolean customerId:uuid? discount:money? startsOn:date?',
  ],
  ['customers', 'name:string phone:mobile? isActive:boolean'],
  ['properties', 'name:string city:string? owner:name?'],
  [
    'units',
    'propertyId:ref:properties label:string kind:enum:apartment|shop|office isCommercial:boolean',
  ],
  [
    'leases',
    'unitId:ref:units managerId:ref:users? startDate:date rent:money status:enum:draft|active|ended?',
  ],
  ['categories', 'name:string parentId:ref:categories?'],
  ['tasks', 'title:string openedById:ref:users assigneeId:ref:users? categoryId:ref:categories?'],
  ['branches', 'name:string cityId:ref:cities street:string openedOn:date'],
];
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

describe('modules of a project on MySQL', () => {
  let root: string;
  const read = (f: string) => readFileSync(join(root, f), 'utf8');
  const run = (bin: string, args: string[], env: Record<string, string> = {}, input?: string) => {
    try {
      return execFileSync(join(root, 'node_modules/.bin', bin), args, {
        cwd: root,
        env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ...env },
        encoding: 'utf8',
        stdio: 'pipe',
        input,
      }).replace(ANSI, '');
    } catch (e) {
      const { stdout, stderr } = e as { stdout?: string; stderr?: string };
      throw new Error(`${bin} ${args.join(' ')}\n${stdout ?? ''}${stderr ?? ''}`, { cause: e });
    }
  };
  const migration = (name: string) => read(`prisma/migrations/${name}/migration.sql`);

  beforeAll(async () => {
    // A project as create-rawasi makes it: the API in apps/api, Prettier and its config at the root.
    const project = join(mkdtempSync(join(tmpdir(), 'make-mysql-')), 'app');
    root = join(project, 'apps/api');
    const skip = new Set(['node_modules', 'dist', 'generated', 'coverage']);
    cpSync(STARTER, root, { recursive: true, filter: (src) => !skip.has(basename(src)) });
    symlinkSync(join(STARTER, 'node_modules'), join(root, 'node_modules'), 'dir');
    cpSync(join(STARTER, '../../.prettierrc.json'), join(project, '.prettierrc.json'));
    symlinkSync(join(STARTER, '../../../../node_modules'), join(project, 'node_modules'), 'dir');
    for (const part of ['schema.prisma', 'migrations']) {
      rmSync(join(root, 'prisma', part), { recursive: true });
      renameSync(join(root, 'prisma/mysql', part), join(root, 'prisma', part));
    }
    await everyFactory(root);
    for (const [i, [resource, fields]] of MODULES.entries())
      await makeModule({
        root,
        resource,
        fields,
        now: new Date(Date.UTC(2027, 0, 2, 3, 4, 5 + i)),
      });
    run('prisma', ['generate'], { DATABASE_URL: 'mysql://x@localhost/x' });
  }, 300_000);
  afterAll(() => rmSync(join(root, '../../..'), { recursive: true, force: true }));

  it('writes the model with MySQL’s types', () => {
    const schema = read('prisma/schema.prisma');
    const line = (model: string, field: string) =>
      new RegExp(`model ${model} \\{[\\s\\S]*?\\n {2}(${field} [^\\n]*)`)
        .exec(schema)?.[1]
        ?.replace(/\s+/g, ' ');
    expect(line('InvoiceItem', 'id')).toBe('id String @id @default(uuid()) @db.Char(36)');
    expect(line('InvoiceItem', 'number')).toBe('number String @db.VarChar(255)');
    expect(line('InvoiceItem', 'notes')).toBe('notes String? @db.Text');
    expect(line('InvoiceItem', 'paidAt')).toBe('paidAt DateTime? @map("paid_at") @db.DateTime(3)');
    expect(line('InvoiceItem', 'customerId')).toBe(
      'customerId String? @map("customer_id") @db.Char(36)',
    );
    expect(line('InvoiceItem', 'searchText')).toBe(
      'searchText String? @map("search_text") @db.LongText',
    );
    expect(line('Customer', 'phone')).toBe('phone String? @db.VarChar(20)');
    expect(line('Customer', 'soundText')).toBe('soundText String? @map("sound_text") @db.LongText');
    // As the starter's own: Prisma's layout leaves nothing to change.
    expect(schema).not.toMatch(/@db\.(Uuid|Timestamptz)|dbgenerated/);
  });

  it('writes the migration in MySQL: the indexes inside, the enum on its column, the keys after', () => {
    const units = migration('20270102030408_units');
    expect(units).toMatch(/^-- One table: units\nCREATE TABLE `units` \(\n {4}`id` CHAR\(36\)/);
    expect(units).toContain("    `kind` ENUM('apartment', 'shop', 'office') NOT NULL,\n");
    expect(units).toMatch(
      /`search_text` LONGTEXT GENERATED ALWAYS AS \(.*`label`.*\) STORED,\n {4}`created_at` DATETIME\(3\) NOT NULL DEFAULT CURRENT_TIMESTAMP\(3\),/,
    );
    expect(units).toContain(`
    INDEX \`units_organization_id_created_at_idx\`(\`organization_id\`, \`created_at\`),
    INDEX \`units_property_id_idx\`(\`property_id\`),
    PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE \`units\` ADD CONSTRAINT \`units_organization_id_fkey\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE \`units\` ADD CONSTRAINT \`units_property_id_fkey\` FOREIGN KEY (\`property_id\`) REFERENCES \`properties\`(\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE;
`);
    expect(units).not.toMatch(/"|rawasi_|COLLATION|CREATE TYPE/);
    // An optional text is searched as an empty one, and the names among them as they sound too.
    const properties = migration('20270102030407_properties');
    expect(properties).toContain(
      "CONCAT(`name`, ' ', COALESCE(`city`, ''), ' ', COALESCE(`owner`, ''))",
    );
    expect(properties).toMatch(
      /\n {4}`sound_text` LONGTEXT GENERATED ALWAYS AS \(.*CONCAT\(`name`, ' ', COALESCE\(`owner`, ''\)\).*\) STORED,\n/,
    );
  });

  it('knows a record by its texts, never by the search text or an id', () => {
    expect(read('src/modules/units/units.sheet.ts')).toContain(
      "ref: { table: 'properties', by: ['name'], scope: 'organization' }",
    );
    expect(read('src/modules/leases/leases.sheet.ts')).toContain(
      "ref: { table: 'users', by: ['name', 'email'], scope: 'member' }",
    );
  });

  it('compiles', () => {
    expect(() => run('tsc', ['--noEmit'])).not.toThrow();
  }, 120_000);

  for (const { name, url } of SERVERS)
    it.runIf(url)(
      `migrates on ${name} without drift and passes its e2e specs`,
      () => {
        const env = { DATABASE_URL: url!, APP_TEMPLATE_DATABASE_URL: url! };
        empty(url!);
        run('prisma', ['migrate', 'deploy'], env);
        noDrift(url!);
        const rows = filled(root, url!);
        const every = (count: number) => count * rows.Organization!;
        expect(rows.Organization).toBeGreaterThan(5);
        expect(rows).toMatchObject({
          InvoiceItem: every(25),
          Lease: every(25),
          Task: every(25),
          Branch: every(8),
        });
        expect(emptyOf(rows)).toEqual([]);
        const specs = [...MODULES.map(([m]) => m), 'demo'].map((m) => `test/e2e/${m}.e2e-spec.ts`);
        const out = run('vitest', ['run', '--project', 'e2e', ...specs], env);
        expect(out).toMatch(/Test Files {2}9 passed/);
        expect(out).not.toMatch(/failed/);
      },
      300_000,
    );

  for (const { name, url } of SERVERS)
    it.runIf(url)(`lets ${name} refuse any write rawasi mcp is asked for`, async () => {
      const query = prismaReadOnly(root);
      expect(await query(url!, "SELECT 'read' AS answer")).toEqual([{ answer: 'read' }]);
      await expect(query(url!, 'CREATE TABLE mcp_should_not_exist (id INT)')).rejects.toThrow(
        /READ ONLY|command denied/,
      );
      await expect(query(url!, "UPDATE roles SET name = 'x'")).rejects.toThrow(
        /READ ONLY|command denied/,
      );
      // The server's root may read and write its files; what an AI tool asks for may not.
      expect(await query(url!, "SELECT LOAD_FILE('/etc/hostname') AS file")).toEqual([
        { file: null },
      ]);
      await expect(
        query(url!, "SELECT 1 INTO OUTFILE '/tmp/mcp_should_not_exist'"),
      ).rejects.toThrow(/denied/i);
      await expect(query(url!, 'SELECT user FROM mysql.user')).rejects.toThrow(/denied/i);
      expect(await query(url!, 'SELECT CURRENT_USER() AS me')).toEqual([{ me: 'rawasi_reader@%' }]);
    });

  it('takes a module out: its table, with the enum on it, and its keys off every role', async () => {
    const done = await removeModule({
      root,
      resource: 'leases',
      now: new Date('2027-01-03T00:00:00Z'),
    });
    expect(read('prisma/schema.prisma')).not.toMatch(/model Lease \{|enum LeaseStatus|Lease\[\]/);
    expect(read(done.dropMigration)).toBe(
      '-- The leases module was removed (rawasi remove:module): its table, and its data, go.\nDROP TABLE `leases`;\n',
    );
    const keys = migration('20270103000001_roles_without_leases');
    expect(keys).toContain('UPDATE `roles`\n');
    expect(keys).toContain('UPDATE `organization_roles`\n');
  });

  for (const { name, url } of SERVERS)
    it.runIf(url)(`and it goes on ${name}: the other keys stay, in their order`, () => {
      const env = { DATABASE_URL: url! };
      const sql = (statement: string) =>
        run('prisma', ['db', 'execute', '--stdin', '--url', url!], env, statement);
      sql(`INSERT INTO roles (id, name, permissions, updated_at) VALUES
  (UUID(), 'Clerk', '["leases:view", "units:view", "leases:delete", "users:view"]', NOW(3)),
  (UUID(), 'Agent', '["leases:view"]', NOW(3)),
  (UUID(), 'Guest', '["sub-leases:view"]', NOW(3));`);
      run('prisma', ['migrate', 'deploy'], env);
      noDrift(url!);
      // A row that is not so stops the statement: `prisma db execute` shows no rows.
      sql(`CREATE TEMPORARY TABLE kept (one INT NOT NULL);
INSERT INTO kept SELECT IF(
  (SELECT GROUP_CONCAT(CONCAT(name, '=', REPLACE(permissions, ' ', '')) ORDER BY name SEPARATOR ' ') FROM roles
    WHERE name IN ('Agent', 'Clerk', 'Guest'))
    = 'Agent=[] Clerk=["units:view","users:view"] Guest=["sub-leases:view"]', 1, NULL);`);
    });

  const empty = (url: string) => {
    const database = new URL(url).pathname.slice(1);
    run(
      'prisma',
      ['db', 'execute', '--stdin', '--url', url],
      { DATABASE_URL: url },
      `DROP DATABASE \`${database}\`; CREATE DATABASE \`${database}\`;`,
    );
  };
  const noDrift = (url: string) =>
    run(
      'prisma',
      [
        'migrate',
        'diff',
        ...['--from-url', url],
        ...['--to-schema-datamodel', 'prisma/schema.prisma'],
        '--exit-code',
      ],
      { DATABASE_URL: url },
    );
});
