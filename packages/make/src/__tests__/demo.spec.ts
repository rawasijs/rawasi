import { describe, expect, it } from 'vitest';
import { demoCall, demoFile, demoImport, demoPath } from '../demo';
import { parseFields } from '../fields';
import { names } from '../names';
import type { Ref } from '../render';

/** Which records the refs of these tests are found among: the organization's own, unless told. */
const SCOPES: Record<string, Ref['scope']> = {
  users: 'member',
  countries: 'none',
  regions: 'none',
  governorates: 'none',
  cities: 'none',
};
const MODELS: Record<string, string> = { categories: 'Category', cities: 'City' };

/** The made-up rows of a module with these fields, as `make:module` writes them before Prettier. */
function rows(
  resource: string,
  spec: string,
  { scoped = true, places = true }: { scoped?: boolean; places?: boolean } = {},
): string {
  const n = names(resource);
  const fields = parseFields(spec).map((f) =>
    f.type === 'enum' ? { ...f, enumName: 'Kind', enumConst: `${f.name.toUpperCase()}_VALUES` } : f,
  );
  const refs = fields
    .filter((f) => f.type === 'ref')
    .map((field): Ref => {
      const table = field.ref!.replace(/-/g, '_');
      const model = MODELS[table] ?? names(field.ref!).model;
      return {
        field,
        model,
        modelCamel: model.charAt(0).toLowerCase() + model.slice(1),
        table,
        back: n.camel,
        self: table === n.table,
        known: [],
        scope: scoped ? (SCOPES[table] ?? 'organization') : 'none',
      };
    });
  return demoFile(n, fields, refs, { scoped, places });
}

/** What each field of a row is given: `{ name: 'person.name' }`. */
const given = (file: string): Record<string, string> =>
  Object.fromEntries(
    [...file.matchAll(/^ +(\w+)(?:: (.*))?,$/gm)].map(([, name, value]) => [name!, value ?? name!]),
  );

describe('made-up rows', () => {
  it('tell of one person, one company, one product, one address a row', () => {
    const customers = rows(
      'customers',
      'name:string nameEn:string? phone:mobile email:string? nationalId:string? notes:text?',
    );
    expect(customers).toContain('const person = faker.person();');
    expect(given(customers)).toMatchObject({
      name: 'person.name',
      nameEn: 'faker.maybe(() => person.nameEn)',
      phone: 'person.mobile',
      email: 'faker.maybe(() => person.email)',
      nationalId: 'faker.maybe(() => faker.nationalId())',
      notes: 'faker.maybe(() => faker.note())',
    });

    const suppliers = rows(
      'suppliers',
      'name:string crNumber:string vatNumber:string contactName:string contactPhone:mobile city:string street:string',
    );
    expect(given(suppliers)).toMatchObject({
      name: 'company.name',
      crNumber: 'company.crNumber',
      vatNumber: 'company.vatNumber',
      contactName: 'person.name',
      contactPhone: 'person.mobile',
      city: 'address.city',
      street: 'address.street',
    });

    const products = rows('products', 'name:string price:money cost:money? sku:string');
    expect(given(products)).toMatchObject({
      name: 'product.name',
      price: 'BigInt(product.price)',
      cost: 'faker.maybe(() => BigInt((product.price / 10) * 7))',
      sku: "`PRO-${String(i + 1).padStart(4, '0')}`",
    });
  });

  it('are what the module is called, else what its fields say', () => {
    const named = (resource: string, spec = 'name:string') => given(rows(resource, spec)).name;
    expect(named('patients')).toBe('faker.personName()');
    expect(named('vendors')).toBe('faker.company().name');
    expect(named('assets')).toBe('faker.product().name');
    expect(named('tickets')).toBe('faker.title()');
    // Nothing tells what these are: the name of a building or a brand.
    expect(named('properties')).toBe('faker.brand()');
    expect(named('accounts', 'name:string email:string')).toBe('person.name');
    expect(named('accounts', 'name:string crNumber:string')).toBe('company.name');
    expect(named('entries', 'name:string price:money')).toBe('product.name');
    // Named by what is to be done, whoever's number it has.
    expect(named('orders', 'name:string phone:mobile')).toBe('faker.title()');
  });

  it('hold what each field is called, of its type', () => {
    const tasks = rows(
      'tasks',
      'title:string number:string details:text departmentName:string link:string customerName:string',
    );
    expect(given(tasks)).toMatchObject({
      title: 'faker.title()',
      number: "`TAS-${String(i + 1).padStart(4, '0')}`",
      details: 'faker.paragraph()',
      departmentName: 'faker.department()',
      link: "'https://example.com'",
      customerName: 'faker.personName()',
    });

    const units = rows(
      'units',
      'rooms:int yearBuilt:int area:int weight:int rent:money amount:money isActive:boolean isLarge:boolean externalId:uuid?',
    );
    expect(given(units)).toMatchObject({
      rooms: 'faker.int(1, 6)',
      yearBuilt: 'faker.int(2010, Number(today.slice(0, 4)))',
      area: 'faker.int(60, 900)',
      weight: 'faker.int(1, 100)',
      rent: 'BigInt(faker.money(1500, 12_000))',
      amount: 'BigInt(faker.money(100, 5000))',
      isActive: 'faker.boolean(0.9)',
      isLarge: 'faker.boolean()',
      externalId: 'faker.maybe(() => randomUUID())',
    });
    expect(units).toContain("import { randomUUID } from 'node:crypto';");

    const employees = rows(
      'employees',
      'name:string gender:enum:male|female jobTitle:string nationality:string status:enum:active|left',
    );
    // A woman's name, job and nationality go with the gender beside them.
    expect(given(employees)).toMatchObject({
      name: 'person.name',
      gender: 'person.gender',
      jobTitle: 'faker.jobTitle(person.gender)',
      nationality: 'faker.nationality(person.gender)',
      status: 'faker.pick(STATUS_VALUES)',
    });
    expect(employees).toContain(
      "import { STATUS_VALUES } from '../../../src/modules/employees/employees.enums';",
    );
  });

  it('are dated around today: what was done before it, what is due after', () => {
    const invoices = rows(
      'invoices',
      'issueDate:date dueDate:date paidAt:datetime? expiresAt:datetime birthDate:date?',
    );
    const day = (from: number, to: number) =>
      `new Date(\`\${faker.date(today, ${from}, ${to})}T00:00:00.000Z\`)`;
    expect(given(invoices)).toMatchObject({
      issueDate: day(-120, -16),
      dueDate: day(-15, 60),
      paidAt: 'faker.maybe(() => faker.instant(now, -120, -16))',
      expiresAt: 'faker.instant(now, -15, 60)',
      birthDate: `faker.maybe(() => ${day(-21900, -7300)})`,
      // A list newest first shows the last one made on top.
      createdAt: 'faker.instant(now, i - 25, i - 24)',
    });
    expect(invoices).toContain('demoInvoices({ prisma, now, today }: Demo)');
    expect(rows('notes', 'title:string')).toContain('demoNotes({ prisma, now }: Demo)');
  });

  it('meet at hours people do, around now, each ending after it starts', () => {
    const appointments = rows(
      'appointments',
      'startsAt:datetime endsAt:datetime? durationMinutes:int guests:int',
    );
    expect(appointments).toContain('const appointment = faker.appointment(now, -20, 30);');
    expect(given(appointments)).toMatchObject({
      startsAt: 'appointment.startsAt',
      endsAt: 'faker.maybe(() => appointment.endsAt)',
      durationMinutes: 'appointment.minutes',
      guests: 'faker.int(1, 8)',
    });
    // Only one of them: nothing to agree with.
    const alone = given(rows('bookings', 'startsAt:datetime'));
    expect(alone.startsAt).toBe('faker.appointment(now, -20, 30).startsAt');
    expect(given(rows('services', 'duration:int')).duration).toBe('faker.int(2, 24) * 5');

    // A stay takes days; a contract started before now, and ends after it.
    const stays = rows('stays', 'checkIn:date checkOut:date nights:int');
    expect(stays).toContain('demoStays({ prisma, now, today }: Demo)');
    expect(stays).toContain('const checkIn = faker.date(today, -20, 30);');
    expect(given(stays)).toMatchObject({
      checkIn: 'new Date(`${checkIn}T00:00:00.000Z`)',
      checkOut: 'new Date(`${faker.date(checkIn, 1, 7)}T00:00:00.000Z`)',
      nights: 'faker.int(1, 7)',
    });
    const contracts = given(rows('contracts', 'startDate:date endDate:date'));
    expect(contracts.startDate).toContain('faker.date(today, -120, -16)');
    expect(contracts.endDate).toContain('faker.date(today, -15, 60)');
    // A time of the day is a text.
    expect(given(rows('shops', 'openingTime:string closingTime:string'))).toMatchObject({
      openingTime: "'09:00'",
      closingTime: "'22:00'",
    });
  });

  it('are fewer where each must be another: branches by city, departments, categories', () => {
    const branches = rows('branches', 'name:string city:string street:string phone:mobile');
    expect(branches).toContain('faker.distinct(8, () => faker.city()).map((city, i) => {');
    expect(branches).toContain('const address = faker.address(city);');
    expect(given(branches)).toMatchObject({
      name: '`فرع ${city.name}`',
      city: 'address.city',
      street: 'address.street',
      createdAt: 'faker.instant(now, i - 8, i - 7)',
    });
    expect(rows('departments', 'name:string')).toContain(
      'faker.distinct(8, () => faker.department()).map((name, i) => ({',
    );
    expect(rows('categories', 'name:string')).toContain('faker.distinct(8, () =>');
    // A project without the seed's places keeps a list of its own.
    expect(rows('cities', 'name:string', { places: false })).toContain(
      'faker.distinct(8, () => faker.city().name)',
    );
  });

  it('point at the organization’s own records and members, once there are any', () => {
    const leases = rows(
      'leases',
      'unitId:ref:units managerId:ref:users signedById:ref:users? categoryId:ref:categories?',
    );
    expect(leases).toContain(
      'const units = await prisma.unit.findMany({ where: { organizationId }, select: { id: true }, take: 500 });',
    );
    expect(leases.match(/prisma\.membership\.findMany/g)).toHaveLength(1);
    expect(leases).toContain('if (units.length === 0 || members.length === 0) continue;');
    expect(given(leases)).toMatchObject({
      organizationId: 'organizationId',
      unitId: 'faker.pick(units).id',
      managerId: 'faker.pick(members).userId',
      signedById: 'faker.maybe(() => faker.pick(members).userId)',
      categoryId: 'categories.length > 0 ? faker.pick(categories).id : null',
    });
  });

  it('leave out a ref to their own module: the record is not there yet', () => {
    const categories = rows('categories', 'name:string parentId:ref:categories?');
    expect(categories).not.toContain('parentId');
    expect(categories).not.toContain('findMany({ where: { organizationId }');
  });

  it('are in one of the seed’s cities, with its region, its governorate and its address', () => {
    const customers = rows(
      'customers',
      'name:string nationalityId:ref:countries? countryId:ref:countries regionId:ref:regions governorateId:ref:governorates cityId:ref:cities? address:string',
    );
    expect(customers).toContain('demoCustomers({ prisma, now, places }: Demo)');
    expect(customers).toContain('const city = places.city(faker);');
    expect(customers).toContain('const address = faker.address(city);');
    // No query of its own: `places` has every city's row.
    expect(customers).not.toMatch(/prisma\.(country|region|governorate|city)\b/);
    expect(given(customers)).toMatchObject({
      nationalityId: 'places.country(faker).id',
      countryId: 'city.countryId',
      regionId: 'city.regionId',
      governorateId: 'city.governorateId',
      cityId: 'city.id',
      address: '`${address.street}، ${address.district}، ${address.city}`',
    });

    // One field tells of the place: nothing to agree with.
    expect(given(rows('vendors', 'name:string countryId:ref:countries')).countryId).toBe(
      'places.country(faker).id',
    );
    const visits = rows('visits', 'regionId:ref:regions');
    expect(given(visits).regionId).toBe('places.city(faker).regionId');
    // Two cities a row are two places.
    expect(given(rows('trips', 'fromCityId:ref:cities toCityId:ref:cities'))).toMatchObject({
      fromCityId: 'places.city(faker).id',
      toCityId: 'places.city(faker).id',
    });
    // A branch is in the city it is named after.
    const branches = rows('branches', 'name:string cityId:ref:cities district:string');
    expect(branches).toContain('faker.distinct(8, () => places.city(faker)).map((city, i) => {');
    expect(given(branches)).toMatchObject({
      name: '`فرع ${city.name}`',
      cityId: 'city.id',
      district: 'address.district',
    });
  });

  it('point at a project’s own cities as at any other module of it', () => {
    const file = rows('customers', 'name:string cityId:ref:cities', { places: false });
    expect(given(file).cityId).toBe('faker.pick(cities).id');
    expect(file).not.toContain('places');
  });

  it('are the app’s, without organizations: added when there are none', () => {
    const leases = rows('leases', 'unitId:ref:units managerId:ref:users?', { scoped: false });
    expect(leases).toContain('if (await prisma.lease.count()) return;');
    expect(leases).toContain('if (units.length === 0) return;');
    expect(leases).not.toMatch(/organization/i);
    expect(given(leases)).toMatchObject({
      unitId: 'faker.pick(units).id',
      managerId: 'users.length > 0 ? faker.pick(users).id : null',
    });
  });

  it('are added by the starter’s index, one line a module', () => {
    const n = names('invoice-items');
    expect(demoPath(n)).toBe('prisma/demo/modules/invoice-items.ts');
    expect(demoImport(n)).toBe("import { demoInvoiceItems } from './modules/invoice-items';\n");
    expect(demoCall(n)).toBe('  await demoInvoiceItems(demo);\n');
    expect(rows('invoice-items', 'name:string')).toContain(
      'export async function demoInvoiceItems(',
    );
  });
});
