import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { factoryNotes, makeFactory, tableProblem } from '../factory';

const INDEX = `import type { PrismaClient } from '../../src/generated/prisma';
// rawasi:demo-imports

export async function fillDemo(demo: Demo) {
  await fillPeople(demo);
  // rawasi:demo-parts
}
`;
const ID = 'id String @id @default(uuid()) @db.Uuid';
const SCHEMA = `
enum Gender {
  MALE
  FEMALE
}

enum LeaseStatus {
  draft
  active
}

model Organization {
  ${ID}
  leases Lease[]

  @@map("organizations")
}

model User {
  ${ID}
  email String @unique
  leases Lease[]

  @@map("users")
}

model Unit {
  ${ID}
  organizationId String @db.Uuid
  code String
  leases Lease[]

  @@unique([organizationId, code])
  @@map("units")
}

model Lease {
  searchText String? @map("search_text")
  soundText String? @map("sound_text")
  ${ID}
  organizationId String @map("organization_id") @db.Uuid
  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  unitId String @map("unit_id") @db.Uuid
  unit Unit @relation(fields: [unitId], references: [id])
  managerId String? @db.Uuid
  manager User? @relation(fields: [managerId], references: [id])
  renewedFromId String? @db.Uuid
  renewedFrom Lease? @relation("Renewal", fields: [renewedFromId], references: [id])
  renewals Lease[] @relation("Renewal")
  tenantName String
  tenantGender Gender
  status LeaseStatus @default(draft)
  rent Decimal @db.Decimal(12, 2)
  total BigInt
  startDate DateTime @db.Date
  endDate DateTime @db.Date
  opensAt DateTime @db.Time(0)
  countryCode String @db.Char(2)
  website String? @db.VarChar(20)
  score Int @db.SmallInt
  rate Decimal @db.Decimal(4, 2)
  version Int @default(1)
  mystery String?
  settings Json
  tags String[]
  payments LeasePayment[]
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@map("leases")
}

model LeasePayment {
  id Int @id
  leaseId String @unique @db.Uuid
  lease Lease @relation(fields: [leaseId], references: [id])
  amount BigInt

  @@map("lease_payments")
}

/// No table of its own name, and called by a word of the language.
model Case {
  id Int @id @default(autoincrement())
  title String @db.VarChar(20)
  caseCode String
  unitCode String
}

model AppSettings {
  id Int @id @default(1)
  email String?
  logo String? @db.Text
  createdAt DateTime @default(now())

  @@map("app_settings")
}

model PhoneLine {
  ${ID}
  organizationId String @unique @db.Uuid
  phone String
  createdAt DateTime @default(now())

  @@map("phone_lines")
}

model Article {
  ${ID}
  locale String
  title String
  searchText String @default("")

  @@map("articles")
}

model Holiday {
  ${ID}
  nameAr String @map("name_ar")
  nameEn String @map("name_en")
  searchText String @default("") @map("search_text")

  @@map("holidays")
}

model Visit {
  day DateTime @id @db.Date
  count Int @default(0)

  @@map("visits")
}

model Scan {
  ${ID}
  image Bytes
  vector Unsupported("tsvector")?
}

model Node {
  ${ID}
  parentId String @db.Uuid
  parent Node @relation("Tree", fields: [parentId], references: [id])
  children Node[] @relation("Tree")
}

model Pair {
  a Int
  b Int
  other PairOf @relation(fields: [a, b], references: [a, b])

  @@id([a, b])
}

model PairOf {
  a Int
  b Int
  pairs Pair[]

  @@id([a, b])
}
`;

const roots: string[] = [];
/** A project with these files, as far as the command reads one. */
function project(files: Record<string, string> = {}): string {
  // Inside this package, so Prettier resolves from the project as it would in a real one.
  const root = mkdtempSync(join(resolve(__dirname, '../..'), '.factory-test-'));
  roots.push(root);
  const all = {
    '.prettierrc.json': JSON.stringify({ singleQuote: true, printWidth: 100 }),
    'prisma/schema.prisma': SCHEMA,
    'prisma/demo/index.ts': INDEX,
    'prisma/demo/places.ts': '',
    ...files,
  };
  for (const [file, text] of Object.entries(all)) {
    if (text === '-') continue;
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return root;
}
const read = (root: string, file: string) => readFileSync(join(root, file), 'utf8');
afterEach(() => roots.splice(0).forEach((root) => rmSync(root, { recursive: true, force: true })));

describe('rawasi make:factory', () => {
  it('writes how a table’s records look, each column by its name and its own type', async () => {
    const root = project();
    const made = await makeFactory({ root, table: 'leases' });
    expect(made).toMatchObject({
      written: ['prisma/demo/modules/leases.ts', 'prisma/demo/index.ts'],
      factory: 'leaseFactory',
    });
    const file = read(root, 'prisma/demo/modules/leases.ts');
    for (const line of [
      "import { Gender, LeaseStatus } from '../../../src/generated/prisma';",
      'tenantName: tenant.name,',
      // By the client's own name for it: any other text would not be a Gender.
      "tenantGender: tenant.gender === 'male' ? Gender.MALE : Gender.FEMALE,",
      'status: faker.pick(Object.values(LeaseStatus)),',
      // In riyals where the column keeps a fraction, in halalas where it does not.
      'rent: faker.money(1500, 12_000) / 100,',
      'total: BigInt(faker.money(100, 5000)),',
      'startDate: new Date(`${start}T00:00:00.000Z`),',
      'endDate: new Date(`${faker.date(start, 365, 365)}T00:00:00.000Z`),',
      "opensAt: new Date(`1970-01-01T${faker.time('07:00', '10:00')}:00.000Z`),",
      'countryCode: faker.country().code,',
      // No longer, and no more, than the column holds.
      'website: faker.maybe(() => faker.website().slice(0, 20)),',
      'score: faker.int(3, 5),',
      'rate: faker.int(1, 10) * 5,',
      'settings: {},',
    ])
      expect(file).toContain(line);
    // Not the database's own, a default nothing says better than, nor a list: it starts empty.
    const [recipe] = file.split('export async function');
    expect(recipe).not.toMatch(
      /\b(id|searchText|soundText|updatedAt|version|tags|payments|unit|manager):/,
    );
    // What nothing tells of is left empty, and told.
    expect(made.left).toEqual(['mystery', 'renewedFromId']);
    expect(file).not.toContain('mystery');
  });

  it('adds them to each organization, pointing at its own records', async () => {
    const root = project();
    await makeFactory({ root, table: 'Lease' });
    const file = read(root, 'prisma/demo/modules/leases.ts');
    for (const line of [
      'if (await prisma.lease.count({ where: { organizationId } })) continue;',
      'unitId: faker.pick(units).id,',
      'managerId: users.length > 0 ? faker.pick(users).userId : null,',
      'createdAt: faker.instant(now, i - 25, i - 24),',
    ])
      expect(file).toContain(line);
    expect(file).not.toContain('skipDuplicates');
    const index = read(root, 'prisma/demo/index.ts');
    expect(index).toContain(
      "import { demoLeases } from './modules/leases';\n// rawasi:demo-imports",
    );
    expect(index).toContain('  await demoLeases(demo);\n  // rawasi:demo-parts');
  });

  it('skips what is there already where a table keeps each once, and dates none it cannot', async () => {
    const root = project();
    await makeFactory({ root, table: 'lease_payments' });
    const file = read(root, 'prisma/demo/modules/lease-payments.ts');
    expect(file).toContain('if (await prisma.leasePayment.count()) return;');
    expect(file).toContain('id: n,');
    expect(file).toContain('skipDuplicates: true,');
    expect(file).not.toContain('createdAt');
  });

  it('adds one where a table keeps one, or one an organization', async () => {
    const root = project();
    await makeFactory({ root, table: 'app_settings' });
    const settings = read(root, 'prisma/demo/modules/app-settings.ts');
    expect(settings).toContain('data: appSettingsList.many(1),');
    // Its id is 1, as the database gives it, and it is not a list to be dated.
    expect(settings).not.toMatch(/\bid:|createdAt|skipDuplicates/);

    await makeFactory({ root, table: 'phone_lines' });
    const lines = read(root, 'prisma/demo/modules/phone-lines.ts');
    expect(lines).toContain('data: phoneLines.many(1, { organizationId }),');

    // A day no two records share is a key of the table's own.
    await makeFactory({ root, table: 'visits' });
    const visits = read(root, 'prisma/demo/modules/visits.ts');
    expect(visits).toContain('day: new Date(`${faker.date(today, ');
    expect(visits).toMatch(/visits\.many\(25\),\n\s+skipDuplicates: true,/);
  });

  it('finds a record by its title where the app keeps the search text itself', async () => {
    const root = project();
    await makeFactory({ root, table: 'articles' });
    const file = read(root, 'prisma/demo/modules/articles.ts');
    expect(file).toContain("import { searchKey } from '@rawasi/shared';");
    expect(file).toContain('const title = faker.headline();');
    expect(file).toContain('searchText: searchKey(title),');
    // And by the very name beside its English.
    await makeFactory({ root, table: 'holidays' });
    const holidays = read(root, 'prisma/demo/modules/holidays.ts');
    expect(holidays).toContain('const [nameAr, nameEn] = faker.pick([');
    expect(holidays).toContain("['عيد الفطر', 'Eid Al-Fitr'],");
    expect(holidays).toContain('searchText: searchKey(nameAr),');
  });

  it('makes a table’s records before those that point at them, whichever came first', async () => {
    const root = project();
    const payments = await makeFactory({ root, table: 'lease_payments' });
    expect(payments.needs).toEqual(['leases']);
    expect(factoryNotes(payments).join()).toContain('pnpm rawasi make:factory leases');
    const leases = await makeFactory({ root, table: 'leases' });
    expect(leases.needs).toEqual(['units']);
    const units = await makeFactory({ root, table: 'units' });
    expect(units.needs).toEqual([]);
    expect(factoryNotes(units)).toEqual([]);
    const calls = read(root, 'prisma/demo/index.ts').match(/await demo\w+/g);
    expect(calls).toEqual(['await demoUnits', 'await demoLeases', 'await demoLeasePayments']);
  });

  it('names what it writes after a model with no table name of its own', async () => {
    const root = project();
    await makeFactory({ root, table: 'case' });
    const file = read(root, 'prisma/demo/modules/case.ts');
    // `const case` is no JavaScript.
    expect(file).toContain('const caseList = caseFactory();');
    expect(file).toContain('title: faker.title().slice(0, 20),');
    expect(file).toContain('export async function demoCase(');
  });

  it('finds a table by any of its names, and says which are like one it has not', () => {
    const root = project();
    for (const name of ['lease_payments', 'lease-payments', 'leasePayments', 'LeasePayment'])
      expect(tableProblem(root, name)).toBeUndefined();
    expect(tableProblem(root, 'lease')).toBeUndefined();
    expect(tableProblem(root, 'lease_item')).toBe(
      'No table called "lease_item" in prisma/schema.prisma. Like it: leases, lease_payments',
    );
    expect(tableProblem(root, 'xyz')).toBe('No table called "xyz" in prisma/schema.prisma');
  });

  it('refuses a table it cannot fill, and writes nothing', async () => {
    const root = project();
    await expect(makeFactory({ root, table: 'Scan' })).rejects.toThrow(
      /^Scan\.image: the made-up data has no Bytes/,
    );
    expect(tableProblem(root, 'Node')).toMatch(/^Node\.parentId: the first record would have none/);
    expect(tableProblem(root, 'Pair')).toMatch(/^Pair\.a: it points at one PairOf together with/);
    expect(existsSync(join(root, 'prisma/demo/modules'))).toBe(false);
    expect(read(root, 'prisma/demo/index.ts')).toBe(INDEX);
  });

  it('never writes over one, nor in a project with nowhere to put it', async () => {
    const root = project({ 'prisma/demo/modules/leases.ts': '// mine' });
    await expect(makeFactory({ root, table: 'leases' })).rejects.toThrow(
      'prisma/demo/modules/leases.ts already exists',
    );
    expect(read(root, 'prisma/demo/modules/leases.ts')).toBe('// mine');
    expect(tableProblem(project({ 'prisma/demo/index.ts': '-' }), 'leases')).toMatch(
      /^prisma\/demo\/index\.ts not found/,
    );
    expect(tableProblem(project({ 'prisma/schema.prisma': '-' }), 'leases')).toMatch(
      /^prisma\/schema\.prisma not found/,
    );
    expect(tableProblem(project({ 'src/app.module.ts': '' }), 'leases')).toContain('no accounts');
    expect(tableProblem(project({ 'prisma/demo/index.ts': '' }), 'leases')).toContain(
      'rawasi:demo-imports',
    );
  });
});
