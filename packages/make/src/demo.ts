import type { Field } from './fields';
import type { Names } from './names';
import { lines, type Part, type Ref } from './render';
import { spec } from './types';

/** Where the starter fills a database with made-up data (`pnpm db:demo`), module by module. */
export const DEMO_INDEX = 'prisma/demo/index.ts';
export const DEMO_MARKERS = { imports: 'rawasi:demo-imports', parts: 'rawasi:demo-parts' } as const;
export const demoPath = (n: Names) => `prisma/demo/modules/${n.kebab}.ts`;

/** The lines `prisma/demo/index.ts` has for a module. */
export const demoImport = (n: Names) => `import { demo${n.pascal} } from './modules/${n.kebab}';\n`;
export const demoCall = (n: Names) => `  await demo${n.pascal}(demo);\n`;

/** How many rows a table gets: more than one page of them; fewer when each must be another. */
const ROWS = 25;
const FEW = 8;

// ── What a field holds, by its name ───────────────────────────────────────────

/** What a row can tell of, made once a row when two of its fields tell of it. */
type Thing = 'person' | 'company' | 'product' | 'city' | 'address' | 'appointment' | 'checkIn';
/** In the order they are made: an address is in the row's city. */
const THINGS: readonly Thing[] = [
  'person',
  'company',
  'product',
  'city',
  'address',
  'appointment',
  'checkIn',
];

interface Value {
  /** The value by itself: `faker.email()`. */
  alone: string;
  /** The same of the row's own thing, beside its other fields: `person.email`. */
  of?: Thing;
  part?: string;
  /** Read from the thing more than once, so it is always made first. */
  whole?: boolean;
}

const just = (alone: string): Value => ({ alone });
const of = (thing: Thing, field: string, alone = `faker.${thing}().${field}`): Value => ({
  alone,
  of: thing,
  part: `${thing}.${field}`,
});
/** «طريق الملك فهد، حي النخيل، الرياض» */
const WHOLE_ADDRESS: Value = {
  alone: '',
  of: 'address',
  part: '`${address.street}، ${address.district}، ${address.city}`',
  whole: true,
};

/**
 * What a ref to one of the seed's places is given (the `places` feature, `prisma/demo/places.ts`):
 * a row's city tells of the governorate, the region and the country it is in.
 */
const PLACES: Readonly<Record<string, Value>> = {
  cities: of('city', 'id', 'places.city(faker).id'),
  governorates: of('city', 'governorateId', 'places.city(faker).governorateId'),
  regions: of('city', 'regionId', 'places.city(faker).regionId'),
  countries: of('city', 'countryId', 'places.country(faker).id'),
};

/** A field's column ends in the words: `email` is `email` and `customer_email`. First match wins. */
type Rules = readonly (readonly [words: string, value: Value])[];
const endsIn = (words: string, column: string) => new RegExp(`(^|_)(${words})$`).test(column);
const matching = (rules: Rules, column: string) =>
  rules.find(([words]) => endsIn(words, column))?.[1];

const STRINGS: Rules = [
  ['email(_address)?', of('person', 'email', 'faker.email()')],
  ['(mobile|phone|whatsapp|telephone)(_number|_no)?', of('person', 'mobile', 'faker.mobile()')],
  ['iban', just('faker.iban()')],
  ['(national_id|iqama|identity|id)(_number|_no)|national_id|iqama', just('faker.nationalId()')],
  ['(cr|commercial_registration)(_number|_no)?', of('company', 'crNumber', 'faker.crNumber()')],
  ['(vat|tax)(_number|_no|_id)?', of('company', 'vatNumber', 'faker.vatNumber()')],
  ['first_name', of('person', 'firstName')],
  ['(last|family)_name', of('person', 'familyName')],
  ['(legal|trade|commercial)_name', of('company', 'name')],
  [
    'nationality',
    { alone: 'faker.nationality()', of: 'person', part: 'faker.nationality(person.gender)' },
  ],
  [
    'job|job_title|position|profession|occupation',
    { alone: 'faker.jobTitle()', of: 'person', part: 'faker.jobTitle(person.gender)' },
  ],
  ['department(_name)?', just('faker.department()')],
  ['city(_name)?', of('address', 'city', 'faker.city().name')],
  ['district|neighbou?rhood', of('address', 'district')],
  ['street(_name)?', of('address', 'street')],
  ['building(_number|_no)', of('address', 'buildingNumber')],
  ['(postal|zip)(_code)?', of('address', 'postalCode')],
  ['(region|province)(_name)?', of('address', 'region')],
  ['address', WHOLE_ADDRESS],
  ['country(_name)?', just('faker.country().name')],
  ['activity|industry|sector', of('company', 'activity')],
  ['category(_name)?', of('product', 'category')],
  ['url|website|link', just("'https://example.com'")],
  ['(ends?|clos(e|es|ing)|finish|to)_(time|hour)', just("'22:00'")],
  ['time|hours?', just("'09:00'")],
  ['title|subject|topic', just('faker.title()')],
  ['notes?|comments?|remarks?|reason|feedback', just('faker.note()')],
  ['description|details|summary|body|content|message', just('faker.sentence()')],
];
const TEXTS: Rules = [
  ['address', WHOLE_ADDRESS],
  ['notes?|comments?|remarks?|reason|feedback', just('faker.note()')],
];
const INTS: Rules = [
  ['quantity|qty|stock|copies|count', just('faker.int(1, 50)')],
  ['guests|people|persons|seats|passengers|attendees|adults|children', just('faker.int(1, 8)')],
  ['floors?|levels?|storeys?', just('faker.int(1, 12)')],
  ['(bed|bath)?rooms?', just('faker.int(1, 6)')],
  ['age', just('faker.int(18, 70)')],
  ['year(_[a-z]+)?', just('faker.int(2010, Number(today.slice(0, 4)))')],
  ['area|size', just('faker.int(60, 900)')],
  ['percent|percentage|rate|progress', just('faker.int(0, 100)')],
  ['rating|stars', just('faker.int(1, 5)')],
  ['minutes|duration', of('appointment', 'minutes', 'faker.int(2, 24) * 5')],
  ['nights', just('faker.int(1, 7)')],
  ['days', just('faker.int(1, 30)')],
  ['order|rank|sort', just('i + 1')],
];
const MONEY: Rules = [
  ['price', of('product', 'price', 'faker.money(50, 3000)')],
  ['cost', { alone: 'faker.money(50, 2000)', of: 'product', part: '(product.price / 10) * 7' }],
  ['salary|wage', just('faker.money(4000, 25_000)')],
  ['rent', just('faker.money(1500, 12_000)')],
  ['deposit|fees?|discount', just('faker.money(50, 1000)')],
  ['budget|capital|value', just('faker.money(10_000, 500_000)')],
];
const BOOLEANS: Rules = [
  ['active|enabled|available|visible|published', just('faker.boolean(0.9)')],
];

const APPOINTMENT = 'faker.appointment(now, -20, 30)';
const CHECK_IN = 'faker.date(today, -20, 30)';
/** What takes hours, a visit or a trip: around now, on the hours people meet at. */
const HOURS: Rules = [
  [
    '(starts?|begins?|from|departs?|departure|scheduled|appointment|visit|meeting|session)(_at|_on|_time|_date|_for)?',
    of('appointment', 'startsAt', `${APPOINTMENT}.startsAt`),
  ],
  [
    '(ends?|finish(es)?|to|until|arrives?|arrival)(_at|_on|_time|_date)?',
    of('appointment', 'endsAt', `${APPOINTMENT}.endsAt`),
  ],
];
/** What takes some days, a stay: out a day or more after in. */
const STAYS: Rules = [
  ['check_?in(_on|_date)?', { alone: CHECK_IN, of: 'checkIn', part: 'checkIn' }],
  [
    'check_?out(_on|_date)?',
    { alone: 'faker.date(today, -15, 60)', of: 'checkIn', part: 'faker.date(checkIn, 1, 7)' },
  ],
];
/**
 * The rest, in days from today: a birthday long ago, what has started or was done before now, and
 * anything else around now, so what ends does so after it started.
 */
const DATES: readonly (readonly [words: string, from: number, to: number])[] = [
  ['birth|birthday|birth_date|date_of_birth|dob', -21_900, -7300],
  [
    '(starts?|begins?|join|hire|issue|purchase|sign|from|since|paid|sent|(?!scheduled|planned|expected|estimated)[a-z]+ed)(_date|_at|_on)?',
    -120,
    -16,
  ],
  ['.*', -15, 60],
];

// ── What a record is, by what it is called ────────────────────────────────────

const words = (list: string) => new Set(list.split(' '));
const PEOPLE = words(
  'agent applicant assignee attendee author barber beneficiary buyer candidate child client coach contact customer doctor donor driver employee engineer guardian guest holder instructor lawyer lead manager member nurse owner parent participant passenger patient person player recipient representative resident seller sender student subscriber supervisor teacher technician tenant trainee trainer user visitor volunteer worker',
);
const COMPANIES = words(
  'agency business company contractor distributor employer establishment factory firm insurer manufacturer merchant organization partner shop sponsor store supplier vendor',
);
const PRODUCTS = words(
  'article asset device equipment good item material part product supply tool',
);
/** Called by what is to be done: «متابعة عرض السعر». */
const WORK = words(
  'activity appointment complaint event issue job meeting order request service task ticket visit',
);

const thingCalled = (word: string): Thing | undefined =>
  PEOPLE.has(word)
    ? 'person'
    : COMPANIES.has(word)
      ? 'company'
      : PRODUCTS.has(word)
        ? 'product'
        : undefined;

/** `InvoiceItem` → `item`: what one of the module's records is. */
const nounOf = (n: Names) => /[A-Z][a-z0-9]*$/.exec(n.model)![0].toLowerCase();

/**
 * Lists nobody keeps the same name twice in: a branch is named after its city, and there is one
 * department and one category of a kind. `each` is what a row is made of, `as` its variable.
 */
const ONE_OF_A_KIND: Readonly<Record<string, { each: string; as: string; name: string }>> = {
  branch: { each: 'faker.city()', as: 'city', name: '`فرع ${city.name}`' },
  office: { each: 'faker.city()', as: 'city', name: '`مكتب ${city.name}`' },
  warehouse: { each: 'faker.city()', as: 'city', name: '`مستودع ${city.name}`' },
  department: { each: 'faker.department()', as: 'name', name: 'name' },
  category: { each: 'faker.product().category', as: 'name', name: 'name' },
  city: { each: 'faker.city().name', as: 'name', name: 'name' },
  country: { each: 'faker.country().name', as: 'name', name: 'name' },
};

const oneOfAKind = (n: Names, fields: Field[]) =>
  fields.some((f) => f.type === 'string' && f.name === 'name')
    ? ONE_OF_A_KIND[nounOf(n)]
    : undefined;

/** What the module's records are: by its name, else by what they have. */
function thingOf(n: Names, fields: Field[]): Thing | undefined {
  const called = thingCalled(nounOf(n));
  if (called || WORK.has(nounOf(n))) return called;
  const has = (columns: RegExp) => fields.some((f) => columns.test(f.column));
  if (has(/^(cr|vat)_number$/)) return 'company';
  if (has(/^(email|mobile|phone|national_id|birth_date|gender|job_title)$/)) return 'person';
  return has(/^(price|cost|sku|barcode)$/) ? 'product' : undefined;
}

/** A short text no rule knows: a name (the record's, or of what the field is called), or a code. */
function named(n: Names, fields: Field[], column: string, english: boolean): Value {
  // `customer_name` and `customer` name the customer, `name` the record itself.
  const word = /(?:^|_)([a-z0-9]+?)(?:_name)?$/.exec(column)?.[1] ?? '';
  const own = word === 'name';
  const thing = own ? thingOf(n, fields) : word === 'full' ? 'person' : thingCalled(word);
  if (english)
    return thing === 'person' || thing === 'company'
      ? of(thing, 'nameEn')
      : just(`\`${n.model.replace(/([a-z0-9])([A-Z])/g, '$1 $2')} \${i + 1}\``);
  if (thing === 'person') return of('person', 'name', 'faker.personName()');
  if (thing) return of(thing, 'name');
  if (endsIn('number|no|code|reference|ref|sku|serial|barcode', column))
    return just(`\`${nounOf(n).slice(0, 3).toUpperCase()}-\${String(i + 1).padStart(4, '0')}\``);
  return just(own && WORK.has(nounOf(n)) ? 'faker.title()' : 'faker.brand()');
}

/** The value a field is given: as the API takes it, before the database's own type. */
function valueOf(n: Names, fields: Field[], f: Field): Value {
  // `name_ar` is a name, `name_en` one in English.
  const column = f.column.replace(/_(ar|en)$|^(arabic|english)_/, '');
  const english = /_en$|^english_/.test(f.column);
  switch (f.type) {
    case 'string':
    case 'text':
      return english
        ? named(n, fields, column, true)
        : (matching(f.type === 'text' ? TEXTS : STRINGS, column) ??
            (f.type === 'text' ? just('faker.paragraph()') : named(n, fields, column, false)));
    case 'mobile':
      return of('person', 'mobile', 'faker.mobile()');
    case 'int':
      return matching(INTS, column) ?? just('faker.int(1, 100)');
    case 'money':
      return matching(MONEY, column) ?? just('faker.money(100, 5000)');
    case 'boolean':
      return matching(BOOLEANS, column) ?? just('faker.boolean()');
    case 'date':
    case 'datetime': {
      const known = matching(f.type === 'date' ? STAYS : HOURS, column);
      if (known) return known;
      const [, from, to] = DATES.find(([when]) => endsIn(when, column))!;
      return just(
        f.type === 'date'
          ? `faker.date(today, ${from}, ${to})`
          : `faker.instant(now, ${from}, ${to})`,
      );
    }
    case 'enum': {
      const any = `faker.pick(${f.enumConst})`;
      const both = f.name === 'gender' && [...f.values!].sort().join() === 'female,male';
      return both ? of('person', 'gender', any) : just(any);
    }
    default:
      return just('randomUUID()');
  }
}

/**
 * The refs to the seed's places, each with its value: the first to a table is where the record is,
 * any other (`toCityId`) somewhere else, and a country called anything but one (`nationalityId`)
 * is somebody's.
 */
function placed(refs: Ref[]): Map<Field, Value> {
  const values = new Map<Field, Value>();
  const told = new Set<string>();
  for (const { field, table } of refs) {
    const value = PLACES[table];
    if (!value) continue;
    const here = !told.has(table) && (table !== 'countries' || field.name === 'countryId');
    if (here) told.add(table);
    values.set(field, here ? value : just(value.alone));
  }
  return values;
}

/** The records a ref is picked from: the variable that holds them, their query, and one's id. */
function pickedFrom(ref: Ref) {
  const member = ref.scope === 'member';
  const list = member
    ? 'members'
    : ref.table.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
  const where = ref.scope === 'none' ? '' : 'where: { organizationId }, ';
  return {
    list,
    query: member
      ? `const members = await prisma.membership.findMany({ ${where}select: { userId: true }, take: 500 });`
      : `const ${list} = await prisma.${ref.modelCamel}.findMany({ ${where}select: { id: true }, take: 500 });`,
    one: `faker.pick(${list}).${member ? 'userId' : 'id'}`,
    /** The same for every organization. */
    shared: ref.scope === 'none',
    needed: !ref.field.optional,
  };
}

const once = (all: string[]) => [...new Set(all)];
/** The lines, one step in. */
const inside = (...l: Part[]) =>
  lines(...l)
    .trimEnd()
    .replace(/^(?=.)/gm, '  ');

/**
 * `prisma/demo/modules/<module>.ts`: made-up rows for the module (@rawasi/seed), added by
 * `pnpm db:demo` where it has none. Each field is given what its name and type say it holds, and
 * fields that tell of one person, company, product or address tell of the same one. With `places`
 * (the project has the seed's places) a record's city, region and address are of one place.
 */
export function demoFile(
  n: Names,
  fields: Field[],
  refs: Ref[],
  { scoped, places }: { scoped: boolean; places: boolean },
): string {
  const kind = oneOfAKind(n, fields);
  const count = kind ? FEW : ROWS;
  const here = placed(places ? refs : []);
  const values = new Map([
    ...here,
    ...fields
      .filter((f) => f.type !== 'ref')
      .map((f): [Field, Value] => [
        f,
        kind && f.name === 'name' ? just(kind.name) : valueOf(n, fields, f),
      ]),
  ]);
  const about = (thing: Thing) => [...values.values()].filter((v) => v.of === thing);
  // The city a branch is named after, or the one a row's refs name: its address is there.
  const byCity = kind?.as === 'city';
  const inCity =
    byCity || (about('city').length > 0 && about('city').length + about('address').length > 1);
  const things = THINGS.filter((thing) => {
    if (thing === 'city') return inCity && !byCity;
    const all = about(thing);
    return all.length > (thing === 'address' && inCity ? 0 : 1) || all.some((v) => v.whole);
  });
  const parents = refs.filter((r) => !r.self && !here.has(r.field)).map(pickedFrom);
  /** The lists a row cannot be made without a record of. */
  const needed = parents.filter((p) => p.needed).map((p) => p.list);
  const made = (value: Value) =>
    value.of && (things.includes(value.of) || (value.of === 'city' && inCity))
      ? value.part!
      : value.alone;
  const row = fields.flatMap((f) => {
    const ref = refs.find((r) => r.field === f);
    const place = here.get(f);
    if (place) return [`${f.name}: ${made(place)},`];
    if (ref) {
      // One of its own records cannot be there yet.
      if (ref.self) return [];
      const { list, one } = pickedFrom(ref);
      if (!f.optional) return [`${f.name}: ${one},`];
      return [
        needed.includes(list)
          ? `${f.name}: faker.maybe(() => ${one}),`
          : `${f.name}: ${list}.length > 0 ? ${one} : null,`,
      ];
    }
    const plain = made(values.get(f)!);
    const stored = spec(f).toDb?.(plain) ?? plain;
    if (f.optional) return [`${f.name}: faker.maybe(() => ${stored}),`];
    return [stored === f.name ? `${f.name},` : `${f.name}: ${stored},`];
  });
  const body = row.join('\n');
  const enums = fields.filter((f) => body.includes(`(${f.enumConst})`)).map((f) => f.enumConst!);

  /** The parents' queries, each once, and what to do when one the rows need has no record. */
  const queries = (shared: boolean, leave: string): Part[] => {
    const asked = parents.filter((p) => p.shared === shared);
    const empty = once(asked.map((p) => p.list).filter((list) => needed.includes(list))).map(
      (list) => `${list}.length === 0`,
    );
    return [
      once(asked.map((p) => p.query)),
      empty.length > 0 && `if (${empty.join(' || ')}) ${leave};`,
    ];
  };

  const record = [
    scoped && 'organizationId,',
    row,
    '// One a day, up to today.',
    `createdAt: faker.instant(now, i - ${count}, i - ${count - 1}),`,
  ];
  // Its row's ids come with the city a branch is named after, when it has a ref to one.
  const each = byCity && here.size > 0 ? 'places.city(faker)' : kind?.each;
  const start = kind
    ? `data: faker.distinct(${count}, () => ${each}).map((${kind.as}, i) => `
    : `data: faker.times(${count}, (i) => `;
  const from: Partial<Record<Thing, string>> = {
    city: 'places.city(faker)',
    address: `faker.address(${inCity ? 'city' : ''})`,
    appointment: APPOINTMENT,
    checkIn: CHECK_IN,
  };
  const first = things.map((thing) => `const ${thing} = ${from[thing] ?? `faker.${thing}()`};`);
  const add = [
    `await prisma.${n.modelCamel}.createMany({`,
    things.length > 0
      ? inside(`${start}{`, inside(first, 'return {', inside(record), '};'), '}),')
      : inside(`${start}({`, inside(record), '})),'),
    '});',
  ];
  const given = [
    'prisma',
    'now',
    [...first, body].some((line) => /\btoday\b/.test(line)) && 'today',
    here.size > 0 && 'places',
  ].filter((part) => part !== false);
  return lines(
    body.includes('randomUUID()') && "import { randomUUID } from 'node:crypto';",
    "import { ArabicFaker } from '@rawasi/seed';",
    enums.length > 0 &&
      `import { ${enums.join(', ')} } from '../../../src/modules/${n.kebab}/${n.kebab}.enums';`,
    "import type { Demo } from '../index';",
    '',
    '/**',
    ` * Made-up ${n.title.toLowerCase()} (\`pnpm db:demo\`), ${scoped ? 'in every organization that has none' : 'when there are none'}.`,
    " * Each field's value was chosen by its name: make it what your screens should show.",
    ' */',
    `export async function demo${n.pascal}({ ${given.join(', ')} }: Demo): Promise<void> {`,
    inside(
      !scoped && `if (await prisma.${n.modelCamel}.count()) return;`,
      `const faker = new ArabicFaker('${n.kebab}');`,
      queries(true, 'return'),
      scoped
        ? [
            'const organizations = await prisma.organization.findMany({',
            `  where: { ${n.camel}: { none: {} } },`,
            '  select: { id: true },',
            "  orderBy: { createdAt: 'asc' },",
            '});',
            'for (const { id: organizationId } of organizations) {',
            inside(queries(false, 'continue'), add),
            '}',
          ]
        : add,
    ),
    '}',
  );
}
