import {
  isSaudiIban,
  isSaudiId,
  normalizeSaudiMobile,
  toBusinessParts,
  vatOf,
} from '@rawasi/shared';
import { ArabicFaker, englishOf, SAUDI_CITIES } from '@rawasi/seed';
import { describe, expect, it } from 'vitest';
import type { Field } from '../fields';
import { ENGLISH } from '../demo/english';
import { demoModule, NOW, run, TODAY, type Given, type Row } from './demo-files';

/**
 * What `make:module` writes for the modules projects make, run for real: a value its column takes
 * in every row, and rows that agree with themselves.
 */
const MODULES: Record<string, string> = {
  customers:
    'name:string nameEn:string? phone:mobile email:string? nationalId:string birthDate:date? gender:enum:male|female cityId:ref:cities? district:string? address:string notes:text?',
  suppliers:
    'name:string crNumber:string vatNumber:string contactName:string contactPhone:mobile iban:string bankName:string email:string landline:string? city:string governorate:string street:string website:string',
  products:
    'name:string sku:string barcode:string price:money cost:money stock:int category:string unit:string color:string size:string description:text imageUrl:string',
  orders:
    'number:string customerName:string phone:mobile address:string status:enum:new|paid total:money discount:money notes:text? placedAt:datetime',
  'order-items': 'orderId:ref:orders productName:string quantity:int unitPrice:money total:money',
  invoices:
    'number:string customerId:ref:customers amount:money vatAmount:money total:money issueDate:date dueDate:date paidAt:datetime? cancelledAt:datetime?',
  'purchase-orders':
    'supplierName:string placedAt:datetime paidAt:datetime? shippedAt:datetime? deliveredAt:datetime? total:money',
  employees:
    'name:string jobTitle:string department:string salary:money hireDate:date nationality:string nationalId:string qualification:string major:string iban:string managerName:string',
  vehicles:
    'plateNumber:string make:string model:string year:int color:string vin:string mileage:int insuranceExpiryDate:date driverName:string driverPhone:mobile',
  trips:
    'fromCityId:ref:cities toCityId:ref:cities departsAt:datetime arrivesAt:datetime price:money seats:int',
  shipments:
    'trackingNumber:string senderName:string senderPhone:mobile receiverName:string receiverPhone:mobile receiverCity:string receiverAddress:string status:string',
  properties:
    'name:string type:string area:int rooms:int bathrooms:int price:money rent:money cityId:ref:cities address:string latitude:string longitude:string',
  leases:
    'unitId:ref:units tenantId:ref:users startDate:date endDate:date rent:money deposit:money status:enum:active|ended',
  appointments:
    'patientName:string patientPhone:mobile doctorName:string startsAt:datetime endsAt:datetime durationMinutes:int reason:string?',
  students:
    'name:string birthDate:date guardianName:string guardianPhone:mobile relation:string grade:string motherName:string',
  courses: 'title:string category:string description:text hours:int price:money startsOn:date',
  dishes: 'name:string category:string price:money calories:int isAvailable:boolean',
  reviews: 'customerName:string rating:int comment:text',
  faqs: 'question:string answer:text position:int',
  documents: 'name:string mimeType:string size:int url:string uploadedBy:string',
  sessions: 'token:uuid device:string? ipAddress:string userAgent:string lastSeenAt:datetime',
  bookings:
    'guestName:string guestPhone:mobile guests:int checkIn:date checkOut:date nights:int pricePerNight:money total:money',
  'hotel-bookings': 'guestName:string roomNumber:string checkIn:datetime checkOut:datetime',
  vacancies: 'title:string department:string salaryFrom:money salaryTo:money description:text',
  meetings: 'title:string startsAt:datetime endsAt:datetime location:string attendees:int',
  'leave-requests':
    'employeeName:string leaveType:string startDate:date endDate:date days:int reason:string approvedAt:datetime?',
  payslips:
    'employeeName:string month:int year:int basicSalary:money housingAllowance:money overtime:money? deductions:money netSalary:money paidOn:date',
  'work-orders':
    'number:string technicianName:string startedAt:datetime? finishedAt:datetime? laborCost:money partsCost:money totalCost:money',
  exams: 'studentName:string subject:string score:int maxScore:int gradedAt:datetime',
  events:
    'name:string capacity:int registeredCount:int availableSeats:int startsAt:datetime endsAt:datetime',
  players: 'name:string position:string shirtNumber:int heightCm:int weightKg:int',
  devices: 'name:string serial:string macAddress:string osVersion:string lastSeenAt:datetime',
  // Nothing says what these hold.
  things:
    'one:string two:text three:int four:money five:boolean six:date seven:datetime eight:uuid',
};

/** The rows of one of them, or of a module of the test's own. */
const rowsOf = async (resource: string, spec = MODULES[resource]!, given?: Given) =>
  (await run(demoModule(resource, spec, given))).added;

const DAY = 86_400_000;
const midnight = (value: Date) => value.getTime() % DAY === 0;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Whether a column of a type takes the value, by the DTO's own limits. */
const takes: Record<Field['type'], (value: unknown, field: Field) => boolean> = {
  string: (v) => typeof v === 'string' && v.length > 0 && v.length <= 200,
  text: (v) => typeof v === 'string' && v.length > 0 && v.length <= 5000,
  int: (v) => Number.isInteger(v) && Math.abs(Number(v)) < 2 ** 31,
  money: (v) => typeof v === 'bigint' && v >= 0n,
  boolean: (v) => typeof v === 'boolean',
  date: (v) => v instanceof Date && midnight(v),
  datetime: (v) => v instanceof Date && !Number.isNaN(v.getTime()),
  uuid: (v) => typeof v === 'string' && UUID.test(v),
  mobile: (v) => typeof v === 'string' && normalizeSaudiMobile(v) === v,
  ref: (v) => typeof v === 'string' && v.length > 0,
  enum: (v, f) => f.values!.includes(v as string),
};
const time = (value: unknown) => (value as Date).getTime();
/** What a clock in Riyadh says. */
const clock = (value: unknown) => toBusinessParts(value as Date).time;

describe('the made-up records of a module', () => {
  it.each(Object.keys(MODULES))('%s: each value is one its column takes', async (resource) => {
    const made = demoModule(resource, MODULES[resource]!);
    const { added } = await run(made);
    // Twenty-five in each of the two organizations, one a day up to now.
    expect(added.map((row) => row.organizationId)).toEqual([
      ...Array<string>(25).fill('first'),
      ...Array<string>(25).fill('second'),
    ]);
    const days = added.slice(0, 25).map((row) => time(row.createdAt));
    expect(days).toEqual([...days].sort((a, b) => a - b));
    expect(days.at(-1)).toBeLessThanOrEqual(NOW.getTime());

    const wrong = added.flatMap((row) =>
      made.fields
        .filter((f) => !(row[f.name] === null && f.optional) && !takes[f.type](row[f.name], f))
        .map((f) => `${f.name}: ${String(row[f.name])}`),
    );
    expect(wrong).toEqual([]);
    expect(Object.keys(added[0]!).sort()).toEqual(
      ['organizationId', 'createdAt', ...made.fields.map((f) => f.name)].sort(),
    );
    const texts = added.flatMap((row) => Object.values(row).filter((v) => typeof v === 'string'));
    expect(texts.filter((v) => /undefined|null|NaN|\[object/.test(v))).toEqual([]);
  });

  it('are the same every time, and each like no other', async () => {
    const customers = await rowsOf('customers');
    expect(await rowsOf('customers')).toEqual(customers);
    const reached = customers.map((row) => row.phone);
    expect(new Set(reached).size).toBe(50);
  });

  it('have numbers and codes that check out', async () => {
    for (const row of await rowsOf('suppliers')) {
      expect(isSaudiIban(row.iban as string)).toBe(true);
      expect(row.vatNumber).toMatch(/^3\d{13}3$/);
    }
    for (const row of await rowsOf('customers'))
      expect(isSaudiId(row.nationalId as string)).toBe(true);
  });

  it('name two people, not one twice', async () => {
    for (const row of await rowsOf('shipments')) {
      expect(row.senderName).not.toBe(row.receiverName);
      expect(row.senderPhone).not.toBe(row.receiverPhone);
    }
    for (const row of await rowsOf('students')) {
      expect(row.guardianName).not.toBe(row.name);
      const age = (NOW.getTime() - time(row.birthDate)) / (365.25 * DAY);
      expect(age).toBeGreaterThanOrEqual(5);
      expect(age).toBeLessThan(19);
    }
  });

  it('add up', async () => {
    for (const row of await rowsOf('order-items'))
      expect(row.total).toBe((row.unitPrice as bigint) * BigInt(row.quantity as number));
    for (const row of await rowsOf('invoices')) {
      expect(row.vatAmount).toBe(BigInt(vatOf(Number(row.total))));
      expect((row.amount as bigint) + (row.vatAmount as bigint)).toBe(row.total);
    }
    for (const row of await rowsOf('vacancies'))
      expect(row.salaryTo as bigint).toBeGreaterThan(row.salaryFrom as bigint);
    for (const row of await rowsOf('bookings')) {
      const nights = (time(row.checkOut) - time(row.checkIn)) / DAY;
      expect(row.nights).toBe(nights);
      expect(row.total).toBe((row.pricePerNight as bigint) * BigInt(nights));
    }
  });

  it('add up with a discount and a delivery fee', async () => {
    const sum = (...parts: unknown[]) =>
      parts.reduce<bigint>((all, part) => all + (part as bigint), 0n);
    const orders = await rowsOf(
      'orders',
      'subtotal:money discount:money? deliveryFee:money vat:money total:money paid:money remaining:money',
    );
    for (const row of orders) {
      expect(sum(row.subtotal, row.deliveryFee, row.vat)).toBe(sum(row.total, row.discount));
      expect(row.vat).toBe(BigInt(vatOf(Number(row.total))));
      expect(sum(row.paid, row.remaining)).toBe(row.total);
      expect([row.subtotal, row.remaining].every((part) => (part as bigint) >= 0n)).toBe(true);
    }
    expect(orders.some((row) => row.discount !== 0n)).toBe(true);
    // Without VAT told, the difference is what they say it is.
    for (const row of await rowsOf('orders', 'subtotal:money shipping:money total:money'))
      expect(sum(row.subtotal, row.shipping)).toBe(row.total);
    for (const row of await rowsOf(
      'invoice-items',
      'name:string quantity:int unitPrice:money discount:money vat:money total:money',
    )) {
      const gross = (row.unitPrice as bigint) * BigInt(row.quantity as number);
      expect(sum(row.total, row.discount)).toBe(gross);
      expect(row.vat).toBe(BigInt(vatOf(Number(row.total))));
    }
    for (const row of await rowsOf(
      'products',
      'name:string price:money salePrice:money oldPrice:money',
    )) {
      expect((row.salePrice as bigint) < (row.price as bigint)).toBe(true);
      expect((row.price as bigint) < (row.oldPrice as bigint)).toBe(true);
    }
    for (const row of await rowsOf(
      'auctions',
      'title:string startingPrice:money currentPrice:money',
    ))
      expect((row.currentPrice as bigint) > (row.startingPrice as bigint)).toBe(true);
  });

  it('cost what each costs, as many times', async () => {
    for (const [spec, each, many, all] of [
      ['pricePerLiter:money liters:int total:money', 'pricePerLiter', 'liters', 'total'],
      ['total:money hours:int ratePerHour:money', 'ratePerHour', 'hours', 'total'],
      ['area:int pricePerMeter:money total:money', 'pricePerMeter', 'area', 'total'],
      [
        'amount:money monthlyInstallment:money installmentsCount:int',
        'monthlyInstallment',
        'installmentsCount',
        'amount',
      ],
    ] as const)
      for (const row of await rowsOf('entries', spec))
        expect((row[each] as bigint) * BigInt(row[many] as number), spec).toBe(row[all]);
    for (const row of await rowsOf('weddings', 'deposit:money total:money'))
      expect((row.deposit as bigint) < (row.total as bigint)).toBe(true);
    for (const row of await rowsOf('meters', 'currentReading:int previousReading:int'))
      expect(row.currentReading as number).toBeGreaterThan(row.previousReading as number);
    for (const row of await rowsOf('contracts', 'visitsPerYear:int'))
      expect(row.visitsPerYear as number).toBeLessThanOrEqual(12);
  });

  it('are the sum of their parts, and never more than there is', async () => {
    for (const row of await rowsOf('payslips')) {
      const [basic, housing, overtime, off, net] = [
        row.basicSalary,
        row.housingAllowance,
        row.overtime,
        row.deductions,
        row.netSalary,
      ] as bigint[];
      expect(basic! + housing! + overtime! - off!).toBe(net);
      // The month and the year of one day, in the year before.
      const month = `${row.year as number}-${String(row.month).padStart(2, '0')}`;
      expect(month >= '2025-12' && month <= TODAY.slice(0, 7)).toBe(true);
    }
    for (const row of await rowsOf('work-orders'))
      expect((row.laborCost as bigint) + (row.partsCost as bigint)).toBe(row.totalCost);
    for (const row of await rowsOf('events'))
      expect((row.registeredCount as number) + (row.availableSeats as number)).toBe(row.capacity);
    for (const row of await rowsOf('gift-cards', 'code:string value:money balance:money'))
      expect((row.balance as bigint) <= (row.value as bigint)).toBe(true);
    for (const row of await rowsOf('budgets', 'budget:money spent:money remaining:money'))
      expect((row.spent as bigint) + (row.remaining as bigint)).toBe(row.budget);
    for (const row of await rowsOf('coupons', 'code:string maxUses:int usedCount:int'))
      expect(row.usedCount as number).toBeLessThanOrEqual(row.maxUses as number);
    const exams = await rowsOf('exams');
    for (const row of exams) {
      expect(row.maxScore).toBe(100);
      expect(row.score as number).toBeLessThanOrEqual(100);
    }
    expect(new Set(exams.map((row) => row.score)).size).toBeGreaterThan(3);
    for (const row of await rowsOf('players')) {
      expect(row.heightCm as number).toBeGreaterThanOrEqual(150);
      expect(row.weightKg as number).toBeGreaterThanOrEqual(50);
    }
  });

  it('happen in order', async () => {
    const steps = ['paidAt', 'shippedAt', 'deliveredAt'];
    const orders = await rowsOf('purchase-orders');
    for (const row of orders) {
      const done = steps.filter((step) => row[step] !== null);
      // Never delivered before it was paid for.
      expect(done).toEqual(steps.slice(0, done.length));
      const times = [row.placedAt, ...done.map((step) => row[step]), NOW].map(time);
      expect(times).toEqual([...times].sort((a, b) => a - b));
    }
    expect(orders.some((row) => row.paidAt === null)).toBe(true);
    expect(orders.some((row) => row.deliveredAt !== null)).toBe(true);

    for (const row of await rowsOf('appointments')) {
      expect(time(row.endsAt) - time(row.startsAt)).toBe((row.durationMinutes as number) * 60_000);
      expect(clock(row.startsAt) >= '08:00' && clock(row.startsAt) <= '21:00').toBe(true);
    }
    for (const row of [...(await rowsOf('leases')), ...(await rowsOf('leave-requests'))])
      expect(time(row.endDate)).toBeGreaterThan(time(row.startDate));
    for (const row of await rowsOf('hotel-bookings')) {
      expect(clock(row.checkIn)).toBe('15:00');
      expect(clock(row.checkOut)).toBe('12:00');
      expect(time(row.checkOut)).toBeGreaterThan(time(row.checkIn));
    }
    // Nothing is finished before it is started.
    for (const spec of [
      'startedAt:datetime? finishedAt:datetime?',
      'startDate:date? endDate:date?',
    ]) {
      const [from, to] = spec.split(' ').map((field) => field.split(':')[0]!);
      const works = await rowsOf('works', spec);
      for (const row of works.filter((made) => made[to!] !== null)) {
        expect(row[from!]).not.toBeNull();
        expect(time(row[to!])).toBeGreaterThan(time(row[from!]));
      }
      for (const end of [from!, to!])
        expect(new Set(works.map((row) => row[end] === null)).size).toBe(2);
    }
    // Somebody approved it when it was approved, and it says so.
    const requests = await rowsOf(
      'requests',
      'approvedBy:string? approvedAt:datetime? isPaid:boolean paidAt:datetime? readAt:datetime?',
    );
    for (const row of requests) {
      expect(row.approvedBy === null).toBe(row.approvedAt === null);
      expect(row.isPaid).toBe(row.paidAt !== null);
    }
    expect(new Set(requests.map((row) => row.isPaid)).size).toBe(2);
    // Done when its time came, or not yet.
    const visits = await rowsOf('service-requests', 'scheduledAt:datetime completedAt:datetime?');
    for (const row of visits.filter((made) => made.completedAt !== null)) {
      expect(time(row.completedAt)).toBeGreaterThan(time(row.scheduledAt));
      expect(time(row.completedAt)).toBeLessThanOrEqual(NOW.getTime());
    }
    expect(new Set(visits.map((row) => row.completedAt === null)).size).toBe(2);
    for (const row of await rowsOf('visitor-logs', 'enteredAt:datetime leftAt:datetime')) {
      expect(time(row.leftAt)).toBeGreaterThan(time(row.enteredAt));
      expect(time(row.leftAt)).toBeLessThanOrEqual(NOW.getTime());
    }
    // A traveller leaves before coming back, and a guest arrives before leaving.
    for (const [resource, from, to] of [
      ['umrah-trips', 'departureDate:date', 'returnDate:date'],
      ['tours', 'departureAt:datetime', 'returnAt:datetime'],
      ['trips', 'departureDate:date', 'arrivalDate:date'],
      ['reservations', 'arrivalDate:date', 'departureDate:date'],
    ] as const) {
      const [first, last] = [from, to].map((field) => field.split(':')[0]!);
      for (const row of await rowsOf(resource, `${to} ${from}`))
        expect(time(row[last!]), resource).toBeGreaterThan(time(row[first!]));
    }
    for (const row of await rowsOf('claims', 'number:string incidentDate:date status:string'))
      expect(time(row.incidentDate)).toBeLessThanOrEqual(NOW.getTime());
    const attendance = await rowsOf(
      'attendance',
      'employeeName:string date:date checkIn:datetime checkOut:datetime',
      { singular: 'attendance-record' },
    );
    for (const row of attendance) {
      expect(time(row.checkOut)).toBeGreaterThan(time(row.checkIn));
      for (const at of [row.checkIn, row.checkOut])
        expect((at as Date).toISOString().slice(0, 10)).toBe(
          (row.date as Date).toISOString().slice(0, 10),
        );
      expect((row.date as Date).toISOString() < TODAY).toBe(true);
    }
  });

  it('call a person by a name, and what is no person by another', async () => {
    const lastWord = (name: unknown) => String(name).split(' ').at(-1)!;
    const faker = new ArabicFaker('families');
    const families = new Set(faker.times(3000, () => lastWord(faker.personName())));
    const isPerson = (name: unknown) => families.has(lastWord(name));
    const named =
      'guideName:string borrowerName:string payerName:string imamName:string headName:string';
    for (const row of await rowsOf(
      'umrah-trips',
      `name:string price:money groupName:string ${named}`,
    )) {
      for (const field of named.split(/:string ?/).filter(Boolean))
        expect(isPerson(row[field]), `${field}: ${String(row[field])}`).toBe(true);
      expect([row.name, row.groupName].some(isPerson)).toBe(false);
    }
    for (const row of await rowsOf(
      'pilgrims',
      'fullName:string passportNumber:string groupName:string',
    ))
      expect([row.fullName, row.groupName].map(isPerson)).toEqual([true, false]);
    // A perfume is for men or women, and is neither.
    for (const row of await rowsOf('perfumes', 'name:string price:money gender:enum:male|female'))
      expect(isPerson(row.name)).toBe(false);
    // Nobody lists every job: whoever does something sounds like it.
    for (const row of await rowsOf(
      'deliveries',
      'riderName:string riderEmail:string sectorName:string',
    )) {
      expect([row.riderName, row.sectorName].map(isPerson)).toEqual([true, false]);
      expect(row.riderEmail).toMatch(/^[a-z]+\.[a-z]+\d*@example\.com$/);
    }
    for (const row of await rowsOf('devices')) {
      // Kept for documents (RFC 7042).
      expect(row.macAddress).toMatch(/^00:00:5e:00:53:[0-9a-f]{2}$/);
      expect(row.osVersion).toMatch(/^\d+\.\d+$/);
    }
  });

  it('are called the same in Arabic and in English', async () => {
    const both = async (resource: string) =>
      (await rowsOf(resource, 'nameAr:string nameEn:string')).map((row) => [
        row.nameAr,
        row.nameEn,
      ]);
    for (const [ar, en] of await both('projects')) {
      expect(ar).toMatch(/^مشروع \S+ \S+$/);
      expect(en).toMatch(/^[A-Z]\w+ [A-Z]\w+ Project$/);
    }
    for (const [ar, en] of await both('perfumes')) {
      expect(ar).toMatch(/^\S+ \S+$/);
      expect(en).toMatch(/^[A-Z]\w+ [A-Z]\w+$/);
    }
    const cities = new Map(SAUDI_CITIES.map((city) => [city.name, city.nameEn]));
    for (const [ar, en] of await both('branches'))
      expect(en).toBe(`${cities.get(String(ar).replace('فرع ', ''))} Branch`);
    for (const [ar, en] of await both('clinics')) {
      expect(ar).toMatch(/^عيادة \S+ \S+$/);
      expect(en).toMatch(/^[A-Z]\w+ [A-Z]\w+ Clinic$/);
    }
    for (const [ar, en] of await both('rooms')) expect(en).toBe(String(ar).replace('غرفة', 'Room'));
    for (const [ar, en] of await both('zones'))
      expect(en).toBe(`North ${cities.get(String(ar).replace('شمال ', ''))}`);
    // What the generator says itself.
    const own =
      'books contracts coupons currencies devices exams holidays packages shifts subjects';
    for (const resource of own.split(' '))
      for (const [ar, en] of await both(resource))
        expect([ar, ENGLISH[String(ar)]]).toEqual([ar, en]);
    // What the seed says in both.
    const said = `categories courses departments dishes events majors nationalities positions posts
      products qualifications services specialties tags tasks units`;
    for (const resource of said.split(/\s+/))
      for (const [ar, en] of await both(resource)) expect(en).toBe(englishOf(String(ar)));
  });

  it('say the same in both languages, whatever the column is', async () => {
    const products = await rowsOf(
      'products',
      'nameAr:string nameEn:string? categoryAr:string categoryEn:string descriptionAr:text descriptionEn:text',
    );
    for (const row of products) {
      if (row.nameEn !== null) expect(row.nameEn).toBe(englishOf(String(row.nameAr)));
      expect(row.categoryEn).toBe(englishOf(String(row.categoryAr)));
      expect(row.descriptionEn).toBe(englishOf(String(row.descriptionAr)));
    }
    expect(products.some((row) => row.nameEn === null)).toBe(true);
    // A text that may be left out is told in both, or in neither.
    const texts = await rowsOf('pages', 'titleAr:string titleEn:string bodyEn:text? bodyAr:text?');
    for (const row of texts)
      if (row.bodyAr === null) expect(row.bodyEn).toBeNull();
      else expect(row.bodyEn).toBe(englishOf(row.bodyAr as string));
    expect(new Set(texts.map((row) => row.bodyAr === null)).size).toBe(2);
    const employees = await rowsOf(
      'employees',
      'fullNameAr:string fullNameEn:string fatherName:string fatherNameEn:string jobTitle:string jobTitleEn:string department:string departmentEn:string nationality:string nationalityEn:string contractTypeAr:string contractTypeEn:string',
    );
    for (const row of employees) {
      const [ar, en] = [row.fullNameAr, row.fullNameEn].map((name) => String(name).split(' '));
      expect(ar![1]).toBe(row.fatherName);
      expect(en).toHaveLength(4);
      expect(en![1]).toBe(row.fatherNameEn);
      expect(row.jobTitleEn).toBe(englishOf(String(row.jobTitle)));
      expect(row.departmentEn).toBe(englishOf(String(row.department)));
      expect(row.nationalityEn).toBe(englishOf(String(row.nationality)));
      expect(row.contractTypeEn).toBe(ENGLISH[String(row.contractTypeAr)]);
    }
    // The department is the one the job is in, in whichever language each is.
    const faker = new ArabicFaker('وظائف');
    const jobs = new Map(faker.times(2000, () => faker.job()).map((job) => [job.titleEn, job]));
    for (const row of await rowsOf('employees', 'jobTitleEn:string departmentEn:string'))
      expect(jobs.get(String(row.jobTitleEn))?.departmentEn).toBe(row.departmentEn);
    const sites = await rowsOf(
      'sites',
      'address:string addressEn:string district:string districtEn:string city:string cityEn:string imageEn:string',
    );
    const cities = new Set(SAUDI_CITIES.map((city) => `${city.name} ${city.nameEn}`));
    for (const row of sites) {
      expect(cities).toContain(`${String(row.city)} ${String(row.cityEn)}`);
      expect(row.districtEn).toBe(englishOf(String(row.district)));
      const [street, district, city] = String(row.address).split('، ');
      expect([district, city]).toEqual([row.district, row.city]);
      expect(row.addressEn).toBe(
        `${englishOf(street!)}, ${String(row.districtEn)}, ${String(row.cityEn)}`,
      );
      expect(row.imageEn).toBe('https://example.com/image.png');
    }
    const cars = await rowsOf(
      'vehicles',
      'make:string makeEn:string model:string modelEn:string color:string colorEn:string typeEn:string plateNumber:string plateNumberEn:string',
    );
    for (const row of cars) {
      expect(row.colorEn).toBe(englishOf(String(row.color)));
      expect(row.typeEn).toMatch(/^(Sedan|SUV|Pickup|Van)$/);
      expect(row.plateNumberEn).toMatch(/^\d{4} [A-Z]{3}$/);
      expect(row.makeEn).toMatch(/^[A-Z]/);
    }
  });

  it('say of a citizen that they are one', async () => {
    const employees = await rowsOf('employees');
    for (const row of employees)
      expect((row.nationalId as string).startsWith('1')).toBe(
        (row.nationality as string).startsWith('سعودي'),
      );
    expect(new Set(employees.map((row) => (row.nationalId as string)[0])).size).toBe(2);
  });
});

describe('a list nobody keeps the same name twice in', () => {
  // Every kind of them, and how many each gets.
  const LISTS: Record<string, number> = {
    ...Object.fromEntries(
      `banks beds branches categories cities colors countries departments desks districts
      governorates lockers majors nationalities neighborhoods offices provinces regions rooms
      specialties tables tags units warehouses`
        .split(/\s+/)
        .map((resource) => [resource, 8]),
    ),
    ...{ qualifications: 5, roles: 5, subjects: 5, currencies: 4, holidays: 4 },
    ...{ packages: 3, plans: 3, shifts: 3 },
  };
  it.each(Object.entries(LISTS))('%s: %i in each organization', async (resource, count) => {
    const added = await rowsOf(resource, 'name:string');
    const names = (id: string) =>
      added.filter((row: Row) => row.organizationId === id).map((row) => row.name);
    for (const id of ['first', 'second']) expect(new Set(names(id)).size).toBe(count);
    expect(added).toHaveLength(count * 2);
  });
});
