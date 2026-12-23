import { describe, expect, it } from 'vitest';
import { demoCall, demoPath, withDemo } from '../demo';
import { names } from '../names';
import { demoModule, type Given } from './demo-files';

const fileOf = (resource: string, spec: string, given?: Given) =>
  demoModule(resource, spec, given).file;
/** What each column of a record is given: `{ name: 'person.name' }`. */
const columns = (file: string): Record<string, string> =>
  Object.fromEntries(
    [...file.matchAll(/^ +(\w+)(?:: (.*))?,$/gm)].map(([, name, value]) => [name!, value ?? name!]),
  );
const given = (resource: string, spec: string, options?: Given) =>
  columns(fileOf(resource, spec, options));
const day = (text: string) => `new Date(\`\${${text}}T00:00:00.000Z\`)`;

describe('a made-up record', () => {
  it('tells of one person, one company, one product, one address', () => {
    const customers = fileOf(
      'customers',
      'name:string nameEn:string? phone:mobile email:string? nationalId:string? notes:text?',
    );
    expect(customers).toContain('const person = faker.person();');
    expect(columns(customers)).toMatchObject({
      name: 'person.name',
      nameEn: 'faker.maybe(() => person.nameEn)',
      phone: 'person.mobile',
      email: 'faker.maybe(() => person.email)',
      nationalId: 'faker.maybe(() => faker.nationalId())',
      notes: 'faker.maybe(() => faker.note())',
    });

    expect(
      given(
        'suppliers',
        'name:string crNumber:string vatNumber:string contactName:string contactPhone:mobile city:string governorate:string street:string',
      ),
    ).toMatchObject({
      name: 'company.name',
      crNumber: 'company.crNumber',
      vatNumber: 'company.vatNumber',
      contactName: 'contact.name',
      contactPhone: 'contact.mobile',
      city: 'address.city',
      governorate: 'address.governorate',
      street: 'address.street',
    });

    expect(given('products', 'name:string price:money cost:money? sku:string')).toMatchObject({
      name: 'product.name',
      price: 'BigInt(product.price)',
      cost: 'faker.maybe(() => BigInt((product.price / 10) * 7))',
      sku: "`PRO-${String(n).padStart(4, '0')}`",
    });
  });

  it('tells of as many as its columns name: a sender and a receiver, not one twice', () => {
    const shipments = fileOf(
      'shipments',
      'senderName:string senderPhone:mobile receiverName:string receiverPhone:mobile receiverCity:string receiverAddress:string',
    );
    expect(shipments).toContain('const sender = faker.person();');
    expect(shipments).toContain('const receiver = faker.person();');
    expect(columns(shipments)).toMatchObject({
      senderName: 'sender.name',
      senderPhone: 'sender.mobile',
      receiverName: 'receiver.name',
      receiverPhone: 'receiver.mobile',
      receiverCity: 'receiverAddress.city',
    });
    // A phone that does not say whose is the customer's, the only one there.
    expect(given('orders', 'customerName:string phone:mobile')).toMatchObject({
      customerName: 'customer.name',
      phone: 'customer.mobile',
    });
  });

  it('is what the module is called, else what its columns say', () => {
    const named = (resource: string, spec = 'name:string') => given(resource, spec).name;
    expect(named('patients')).toBe('faker.personName()');
    expect(named('vendors')).toBe('faker.company().name');
    expect(named('assets')).toBe('faker.product().name');
    expect(named('dishes')).toBe('faker.dish().name');
    expect(named('courses')).toBe('faker.course().name');
    expect(named('properties')).toBe('faker.property().name');
    expect(named('regions')).toBe('faker.pick(SAUDI_REGIONS).name');
    expect(fileOf('regions', 'name:string')).toContain(
      "import { defineFactory, SAUDI_REGIONS } from '@rawasi/seed';",
    );
    expect(named('tickets')).toBe('faker.title()');
    expect(named('clinics')).toBe('`عيادة ${faker.brand()}`');
    expect(named('accounts', 'name:string email:string')).toBe('person.name');
    expect(named('accounts', 'name:string crNumber:string')).toBe('company.name');
    expect(named('entries', 'name:string barcode:string')).toBe('faker.product().name');
    // A price is a trip's or a hall's as often as a product's.
    expect(named('entries', 'name:string price:money')).toBe('faker.brand()');
    // What is written in is called by whoever did.
    expect(named('orders', 'name:string total:money')).toBe('faker.title()');
    expect(named('orders', 'name:string phone:mobile')).toBe('person.name');
  });

  it('holds what each column is called, of its type', () => {
    const tasks = given(
      'tasks',
      'title:string number:string details:text departmentName:string link:string customerName:string path:string startDate:string',
    );
    expect(tasks).toMatchObject({
      title: 'faker.title()',
      number: "`TAS-${String(n).padStart(4, '0')}`",
      details: 'faker.paragraph()',
      departmentName: 'faker.department()',
      link: 'faker.website()',
      customerName: 'faker.personName()',
      path: '`/${faker.digits(4)}`',
      startDate: 'faker.date(today, -15, 60)',
    });

    const units = given(
      'units',
      'rooms:int yearBuilt:int area:int weight:int number:int rent:money amount:money isActive:boolean isLarge:boolean externalId:uuid? imageUrl:string photo:text',
    );
    expect(units).toMatchObject({
      rooms: 'property.rooms',
      yearBuilt: 'faker.int(2010, Number(today.slice(0, 4)))',
      area: 'property.area',
      weight: 'faker.int(1, 100)',
      number: 'n',
      rent: 'BigInt(property.rent)',
      amount: 'BigInt(faker.money(100, 5000))',
      isActive: 'faker.boolean(0.9)',
      isLarge: 'faker.boolean()',
      externalId: 'faker.maybe(() => faker.uuid())',
      // The faker's own images are longer than a short text may be.
      imageUrl: "'https://example.com/image.png'",
      photo: 'faker.image()',
    });
  });

  it('agrees with itself: a gender and a job, an ID and where they are from, least and most', () => {
    const employees = fileOf(
      'employees',
      'name:string gender:enum:male|female jobTitle:string department:string nationality:string nationalId:string status:enum:active|left',
    );
    expect(employees).toContain('const job = faker.job(person.gender);');
    expect(employees).toContain('const nationality = faker.nationality(person.gender);');
    expect(columns(employees)).toMatchObject({
      name: 'person.name',
      gender: 'person.gender',
      jobTitle: 'job.title',
      department: 'job.department',
      nationality: 'nationality',
      nationalId: "faker.nationalId(nationality.startsWith('سعودي') ? 'citizen' : 'resident')",
      status: 'faker.pick(STATUS_VALUES)',
    });
    expect(employees).toContain(
      "import { STATUS_VALUES } from '../../../src/modules/employees/employees.enums';",
    );
    const vacancies = fileOf('vacancies', 'salaryFrom:money salaryTo:money minAge:int maxAge:int');
    expect(vacancies).toContain('const salaryFrom = faker.money(4000, 25_000);');
    expect(columns(vacancies)).toMatchObject({
      salaryFrom: 'BigInt(salaryFrom)',
      salaryTo: 'BigInt(salaryFrom + faker.money(500, 5000))',
      minAge: 'minAge',
      maxAge: 'minAge + faker.int(1, 10)',
    });
  });

  it('adds up: a total of its price and quantity, the VAT inside it', () => {
    expect(
      given('order-items', 'productName:string quantity:int price:money total:money'),
    ).toMatchObject({
      productName: 'product.name',
      quantity: 'quantity',
      price: 'BigInt(product.price)',
      total: 'BigInt(product.price * quantity)',
    });
    const invoices = fileOf('invoices', 'amount:money vatAmount:money total:money discount:money');
    expect(invoices).toContain("import { vatOf } from '@rawasi/shared';");
    expect(invoices).toContain('const total = faker.money(100, 5000);');
    expect(columns(invoices)).toMatchObject({
      amount: 'BigInt(total - vatOf(total) + discount)',
      vatAmount: 'BigInt(vatOf(total))',
      total: 'BigInt(total)',
      discount: 'BigInt(discount)',
    });
  });

  it('is dated around today: what was done before it, what is due after', () => {
    const invoices = fileOf(
      'invoices',
      'issueDate:date dueDate:date paidAt:datetime? expiresAt:datetime birthDate:date? cancelledAt:datetime?',
    );
    expect(columns(invoices)).toMatchObject({
      issueDate: day('faker.date(today, -120, -16)'),
      dueDate: day('faker.date(today, -15, 60)'),
      expiresAt: 'faker.instant(now, -15, 60)',
      birthDate: `faker.maybe(() => ${day('faker.birthDate(today)')})`,
      // Few are: the rest of the list has none.
      cancelledAt: 'faker.maybe(() => cancelledAt, 0.1)',
    });
    expect(given('notes', 'sentAt:datetime').sentAt).toBe('faker.instant(now, -120, 0)');

    // One after the other, as far as it got.
    const orders = fileOf(
      'purchase-orders',
      'placedAt:datetime paidAt:datetime? shippedAt:datetime? deliveredAt:datetime?',
    );
    expect(orders).toContain(
      'const [paidAt, shippedAt, deliveredAt] = faker.timeline(now, 3, -15, 0);',
    );
    expect(orders).toContain('const reached = faker.int(0, 3);');
    expect(columns(orders)).toMatchObject({
      placedAt: 'faker.instant(now, -120, -16)',
      paidAt: 'reached > 0 ? paidAt : null',
      shippedAt: 'reached > 1 ? shippedAt : null',
      deliveredAt: 'reached > 2 ? deliveredAt : null',
    });
  });

  it('is at hours people meet at, each ending after it starts', () => {
    const appointments = fileOf(
      'appointments',
      'startsAt:datetime endsAt:datetime? durationMinutes:int guests:int',
    );
    expect(appointments).toContain('const appointment = faker.appointment(now, -20, 30);');
    expect(columns(appointments)).toMatchObject({
      startsAt: 'appointment.startsAt',
      endsAt: 'faker.maybe(() => appointment.endsAt)',
      durationMinutes: 'appointment.minutes',
      guests: 'faker.int(1, 8)',
    });
    // Only one of them: nothing to agree with. A call has happened, on its own day.
    expect(given('meetings', 'startsAt:datetime').startsAt).toBe(
      'faker.appointment(now, -20, 30).startsAt',
    );
    const calls = fileOf('calls', 'date:date startedAt:datetime');
    expect(calls).toContain('const appointment = faker.appointment(now, -60, -1);');
    expect(columns(calls).date).toBe(day('businessToday(appointment.startsAt)'));
    // A time of the day is a text.
    expect(given('shops', 'openingTime:string closingTime:string')).toMatchObject({
      openingTime: "faker.time('07:00', '10:00')",
      closingTime: "faker.time('21:00', '23:00')",
    });
    const attendance = fileOf('attendance', 'date:date checkIn:datetime checkOut:datetime?', {
      singular: 'attendance-record',
    });
    expect(attendance).toContain('const day = faker.date(today, -30, -1);');
    expect(columns(attendance)).toMatchObject({
      date: day('day'),
      checkIn: "new Date(businessInstant(day, faker.time('07:00', '09:00')))",
    });
  });

  it('lasts as long as such a thing does: nights, a leave, a year', () => {
    const stays = fileOf('stays', 'checkIn:date checkOut:date nights:int');
    expect(stays).toContain('const days = faker.int(1, 7);');
    expect(stays).toContain('const from = faker.date(today, -20, 30);');
    expect(columns(stays)).toMatchObject({
      checkIn: day('from'),
      checkOut: day('faker.date(from, days, days)'),
      nights: 'days',
    });
    const contracts = fileOf('contracts', 'startDate:date endDate:date');
    expect(contracts).toContain('const start = faker.date(today, -380, -16);');
    expect(columns(contracts)).toMatchObject({
      startDate: day('start'),
      endDate: day('faker.date(start, 365, 365)'),
    });
    expect(given('leave-requests', 'type:string reason:string?')).toMatchObject({
      type: "faker.pick(['سنوية', 'مرضية', 'اضطرارية'])",
      reason: "faker.maybe(() => faker.pick(['ظرف عائلي', 'موعد طبي', 'سفر']))",
    });
  });
});

describe('its factory', () => {
  it('is a function of what it needs, for the module’s own tests too', () => {
    const notes = fileOf('notes', 'title:string');
    expect(notes).toContain('export const noteFactory = () =>');
    expect(notes).toContain("defineFactory('notes', (faker) => ({");
    expect(notes).toContain(
      ' *   await prisma.note.create({ data: notes.make({ organizationId }) });',
    );
    expect(notes).toContain('demoNotes({ prisma, now }: Demo)');
    expect(notes).toContain('const notes = noteFactory();');

    const tasks = fileOf('tasks', 'dueDate:date openedAt:datetime categoryId:ref:categories');
    expect(tasks).toContain(
      "export const taskFactory = ({ now, today }: Pick<Demo, 'now' | 'today'>) =>",
    );
    expect(tasks).toContain('demoTasks(demo: Demo)');
    expect(tasks).toContain('const { prisma, now } = demo;');
    expect(tasks).toContain('const tasks = taskFactory(demo);');
    expect(tasks).toContain('tasks.make({ organizationId, categoryId })');
  });

  it('takes no more than it uses', () => {
    // Nothing of its own to make up, or only its number.
    expect(fileOf('links', 'unitId:ref:units')).toContain("defineFactory('links', () => ({");
    expect(fileOf('steps', 'position:int')).toContain("defineFactory('steps', (_, n) => ({");
  });
});

describe('pnpm db:demo', () => {
  it('adds a module’s records to each organization that has none, the newest first', () => {
    const notes = fileOf('notes', 'title:string');
    expect(notes).toContain(
      'if (await prisma.note.count({ where: { organizationId } })) continue;',
    );
    expect(notes).toContain('data: notes.many(25, (faker, i) => ({');
    expect(columns(notes)).toMatchObject({
      organizationId: 'organizationId',
      createdAt: 'faker.instant(now, i - 25, i - 24)',
    });
  });

  it('adds fewer where each must be another: branches by city, departments, plans', () => {
    const branches = fileOf('branches', 'name:string city:string street:string phone:mobile');
    expect(branches).toContain("branches.distinct(8, 'name', (faker, i) => ({");
    expect(branches).toContain('const address = faker.address(city);');
    expect(columns(branches)).toMatchObject({
      name: '`فرع ${city.name}`',
      city: 'address.city',
      street: 'address.street',
      createdAt: 'faker.instant(now, i - 8, i - 7)',
    });
    expect(fileOf('departments', 'name:string')).toContain("departments.distinct(8, 'name',");
    expect(fileOf('plans', 'name:string')).toContain("plans.distinct(3, 'name',");
    // Without a name nothing is there twice.
    expect(fileOf('branches', 'phone:mobile')).toContain('branches.many(25,');
  });

  it('points at the organization’s own records and members, once there are any', () => {
    const leases = fileOf(
      'leases',
      'unitId:ref:units managerId:ref:users signedById:ref:users? categoryId:ref:categories?',
    );
    expect(leases).toContain(
      'const units = await prisma.unit.findMany({ where: { organizationId }, select: { id: true }, take: 500 });',
    );
    expect(leases.match(/prisma\.membership\.findMany/g)).toHaveLength(1);
    expect(leases).toContain('if (units.length === 0 || users.length === 0) continue;');
    expect(columns(leases)).toMatchObject({
      unitId: 'faker.pick(units).id',
      managerId: 'faker.pick(users).userId',
      signedById: 'faker.maybe(() => faker.pick(users).userId)',
      categoryId: 'categories.length > 0 ? faker.pick(categories).id : null',
    });
  });

  it('leaves out a ref to their own module: the record is not there yet', () => {
    const categories = fileOf('categories', 'name:string parentId:ref:categories?');
    expect(categories).not.toContain('parentId');
    expect(categories).not.toContain('prisma.category.findMany');
  });

  it('adds the app’s own, without organizations, when there are none', () => {
    const leases = fileOf('leases', 'unitId:ref:units managerId:ref:users?', { scoped: false });
    expect(leases).toContain('if (await prisma.lease.count()) return;');
    expect(leases).toContain('if (units.length === 0) return;');
    expect(leases).not.toMatch(/organization/i);
    expect(columns(leases)).toMatchObject({
      unitId: 'faker.pick(units).id',
      managerId: 'users.length > 0 ? faker.pick(users).id : null',
    });
  });

  it('does it from the starter’s index, one line a module, before those that point at it', () => {
    const n = names('invoice-items');
    expect(demoPath(n)).toBe('prisma/demo/modules/invoice-items.ts');
    expect(demoCall(n)).toBe('await demoInvoiceItems(demo);');
    const index = [
      "import { people } from './people';",
      '// rawasi:demo-imports',
      'async function fillDemo(demo) {',
      '  // rawasi:demo-parts',
      '}',
      '',
    ].join('\n');
    const items = withDemo(index, n);
    expect(items).toContain(
      "import { demoInvoiceItems } from './modules/invoice-items';\n// rawasi:demo-imports",
    );
    expect(items).toContain('  await demoInvoiceItems(demo);\n  // rawasi:demo-parts');
    expect(withDemo(items, names('invoices'), [names('payments'), n])).toContain(
      '  await demoInvoices(demo);\n  await demoInvoiceItems(demo);\n  // rawasi:demo-parts',
    );
    expect(() => withDemo('', n)).toThrow('rawasi:demo-imports');
  });
});

describe('a record that is somewhere', () => {
  it('is in one of the seed’s cities, with its region, its governorate and its address', () => {
    const customers = fileOf(
      'customers',
      'name:string nationalityId:ref:countries? countryId:ref:countries regionId:ref:regions governorateId:ref:governorates cityId:ref:cities? address:string',
    );
    expect(customers).toContain("({ places }: Pick<Demo, 'places'>) =>");
    expect(customers).toContain('const city = places.city(faker);');
    expect(customers).toContain('const address = faker.address(city);');
    // No query of its own: `places` has every city's row.
    expect(customers).not.toMatch(/prisma\.(country|region|governorate|city)\b/);
    expect(columns(customers)).toMatchObject({
      nationalityId: 'faker.maybe(() => places.country(faker).id)',
      countryId: 'city.countryId',
      regionId: 'city.regionId',
      governorateId: 'city.governorateId',
      cityId: 'faker.maybe(() => city.id)',
      address: '`${address.street}، ${address.district}، ${address.city}`',
    });

    // One column tells of the place: nothing to agree with.
    expect(given('vendors', 'name:string countryId:ref:countries').countryId).toBe(
      'places.country(faker).id',
    );
    expect(given('visits', 'regionId:ref:regions').regionId).toBe('places.city(faker).regionId');
    // Two cities are two places.
    expect(given('trips', 'fromCityId:ref:cities toCityId:ref:cities')).toMatchObject({
      fromCityId: 'places.city(faker).id',
      toCityId: 'places.city(faker).id',
    });
    // A branch is in the city it is named after.
    expect(given('branches', 'name:string cityId:ref:cities district:string')).toMatchObject({
      name: '`فرع ${city.name}`',
      cityId: 'city.id',
      district: 'faker.address(city).district',
    });
  });

  it('points at a project’s own cities as at any other module of it', () => {
    const file = fileOf('customers', 'name:string cityId:ref:cities', { places: false });
    expect(columns(file).cityId).toBe('faker.pick(cities).id');
    expect(file).not.toContain('places');
  });
});
