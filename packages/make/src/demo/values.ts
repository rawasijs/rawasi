import type { Field } from '../fields';
import type { Names } from '../names';
import type { Ref } from '../render';
import { spec } from '../types';
import { agree, endsIn, isRare, measured, SEARCHED } from './agree';
import { saidInEnglish } from './english';
import {
  BRANDED,
  GOODS,
  hasHappened,
  isChild,
  isInBoth,
  isLeave,
  isMessage,
  isSpoken,
  isStay,
  isTaught,
  isTrip,
  isWorkday,
  isWrittenIn,
  lastsWeeks,
  lastsYear,
  nounOf,
  numberOf,
  PLACES_OF_WORK,
  thingCalled,
  thingOf,
  THINGS,
  titled,
  type Thing,
} from './nouns';
import {
  BEGAN,
  BIRTHDAYS,
  BOOLEANS,
  DONE,
  HOURS,
  INTS,
  LEAVE,
  LONG_AGO,
  MONEY,
  OF_CHILDREN,
  OF_EXAMS,
  OF_FILES,
  OF_LEAVES,
  OF_MESSAGES,
  OF_PLAYERS,
  OWN,
  RATED,
  STAY,
  STRINGS,
  TEXTS,
  TRIP,
  VISIT,
  WORKDAY,
  YEAR,
  type Rule,
} from './rules';

/** A column to give a value: a field of `make:module`, or one of a table that is there already. */
export interface Column extends Omit<Field, 'type'> {
  /**
   * `bigint`: a sum of money, else a number; `decimal`: a number with a fraction, money in riyals;
   * `time`: of the day, as a date.
   */
  type: Field['type'] | 'bigint' | 'decimal' | 'time' | 'json';
  /** It has a default, which stands when nothing says what the column holds. */
  preset?: boolean;
  /** Its numbers are smaller than this. */
  below?: number;
  /** How the table keeps the value made, when it is not as a field of its type is kept. */
  stored?: (value: string) => string;
}

/** What a column is given, `@` being the thing it is read from. */
interface Value {
  text: string;
  of?: Thing;
  /** Whose: `customer` in `customer_name`; '' when the column does not say. */
  role: string;
  /** When no other column tells of that thing. */
  alone?: string;
  /** Any value of its type: nothing says what the column holds. */
  guess?: true;
}
/** One of the things a row tells of, and the columns that read it. */
interface Group {
  thing: Thing;
  role: string;
  values: Value[];
  name: string;
  made: string;
  /** Read by another thing too: a price, by the total. */
  needed: boolean;
}

const words = (column: string) => column.split('_');
const lastWord = (column: string) => words(column).at(-1)!;
export const camel = (column: string) =>
  column.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const just = (text: string): Value => ({ text, role: '' });
const guess = (text: string): Value => ({ text, role: '', guess: true });

/** `LEASE_STATUS_VALUES`, or the type in `Object.values(LeaseStatus)`: what a file imports. */
export const enumIn = (f: Column) => /\w+(?=\)?$)/.exec(f.enumConst ?? '')?.[0];

/** The first of the rules that `column` ends in the words of; `whole`: that it is, word for word. */
function find(rules: readonly Rule[], column: string, whole = false): Value | undefined {
  for (const [said, text, of, alone] of rules) {
    const found = new RegExp(`^${whole ? '()' : '(?:(.+?)_)?'}(?:${said})$`).exec(column);
    if (found) return { text, of: of as Thing | undefined, role: found[1] ?? '', alone };
  }
  return undefined;
}

/** `name_ar` is a name, and `name_en` and `english_name` one in English. */
const IN_ARABIC = /_ar(abic)?$|^arabic_/;
const IN_ENGLISH = /_en(glish)?$|^english_/;
export const isEnglish = (column: string) => IN_ENGLISH.test(column);
/** What a column holds, whichever language it is in. */
export const inEither = (column: string) => column.replace(IN_ARABIC, '').replace(IN_ENGLISH, '');

/** The most a number read from a thing can be, and one that counts its records. */
const MOST: Readonly<Record<string, number>> = {
  n: 1000,
  '@.area': 1000,
  '@.bathrooms': 10,
  '@.hours': 100,
  '@.minutes': 300,
  '@.rating': 5,
  '@.rooms': 10,
  '@.year': 2100,
};
/** The most a number can be, as it is made: `faker.int(1, 10) * 5`. */
function mostOf({ text, of }: Value): number {
  const made = text === '@' ? THINGS[of!] : text;
  const [, most, times] = /^faker\.int\([\d_]+, ([\d_]+)\)(?: \* (\d+))?$/.exec(made) ?? [];
  return most ? Number(most.replace(/_/g, '')) * Number(times ?? 1) : (MOST[made] ?? Infinity);
}

/**
 * The value of each column of one table, by its name and its type. A row's columns agree: those
 * that tell of one person, one product or one address are read from the same one, `customer_name`
 * and `customer_phone` from the customer and `receiver_name` from somebody else.
 */
class Table {
  readonly noun: string;
  /** Every word of what a record is called: `leave` and `request`. */
  private readonly called: readonly string[];
  /** What each of its records is: by what the table is called, else by its columns. */
  readonly own?: Thing;

  constructor(
    private readonly n: Names,
    private readonly fields: readonly Column[],
  ) {
    this.noun = nounOf(n);
    this.called = n.model.match(/[A-Z][a-z0-9]*/g)?.map((word) => word.toLowerCase()) ?? [];
    this.own = this.thing();
  }

  private has(columns: RegExp, type?: Column['type']): boolean {
    return this.fields.some((f) => columns.test(f.column) && (!type || f.type === type));
  }

  private thing(): Thing | undefined {
    const company = this.has(/^(commercial_registration|cr|tax|vat)_(number|no)$/);
    const person = this.has(
      /^(birth_?date|date_of_birth|first_name|iqama(_number)?|job_title|national_id)$/,
    );
    const called = thingCalled(this.noun);
    // A customer with a commercial registration is a company.
    if (called) return called === 'person' && company && !person ? 'company' : called;
    if (this.isRentedUnit() || this.has(/^(bath|bed)rooms?$/)) return 'property';
    if (titled(this.noun)) return undefined;
    if (company) return 'company';
    if (person || this.has(/^(email|mobile|phone)$/)) return 'person';
    // A fine has a plate too.
    if (this.has(/^plate(_number|_no)?$/) && this.has(/^(brand|make|model|year)$/))
      return 'vehicle';
    if (this.has(/^(barcode|sku|stock)$/)) return 'product';
    // What has a price and a gender is for men or women, not one of them.
    return this.has(/^(gender|sex)$/) && !this.has(/(^|_)(cost|price)$/) ? 'person' : undefined;
  }

  /** A unit of a building, not one things are counted in. */
  private isRentedUnit(): boolean {
    return (
      this.noun === 'unit' &&
      this.has(/^(area|bathrooms?|(bed)?rooms?|floor|rent|(building|compound|property|tower)_id)$/)
    );
  }

  /** What is sold here: the record itself, or what a column names. */
  private goods(): Thing | undefined {
    if (this.own && GOODS.includes(this.own)) return this.own;
    return this.fields
      .map((f) => thingCalled(lastWord(f.column.replace(/_(name|title)$/, ''))))
      .find((thing) => thing && GOODS.includes(thing));
  }

  /** `value` with whose it is told once: `product_name` in `products` is the product's own. */
  private settled(value: Value, thing?: Thing): Value {
    if ((value.of as string) === 'goods') {
      const goods = this.goods();
      if (goods) return this.settled({ ...value, of: goods });
      // Nothing is named: all a row can tell of it is its kind, and what it costs.
      if (!value.text.includes('@.price')) return { ...value, of: 'product', alone: undefined };
      return this.settled({ ...value, text: value.text.replace('@.price', '@'), of: 'price' });
    }
    const of = value.of ?? thing;
    const told = value.text.includes('@') ? of : undefined;
    // The contact and the contact person are one.
    const role = value.role.replace(/_person$/, '');
    return { ...value, of: told, role: [this.noun, told].includes(role) ? '' : role };
  }

  /** What a column says of a thing it names: `customer_phone`, `product_price`, `car_model`. */
  private ofNamed(kind: 'texts' | 'numbers', general: readonly Rule[], column: string) {
    const all = words(column);
    for (let end = all.length - 1; end > 0; end--) {
      const thing = thingOf(all[end - 1]!);
      if (!thing) continue;
      const rest = all.slice(end).join('_');
      const found =
        find(OWN[thing]?.[kind] ?? [], rest, true) ??
        find(
          general.filter(([, , of]) => of === thing),
          rest,
          true,
        );
      if (found) return this.settled({ ...found, role: all.slice(0, end).join('_') }, thing);
    }
    return undefined;
  }

  /** A column that is the name of something: `customer`, `project`, `branch_name`. */
  private nameOf(column: string): Value | undefined {
    const base = column.replace(/_(name|title)$/, '');
    const word = lastWord(base);
    const title = titled(word);
    if (title) return this.settled({ ...title, role: words(base).slice(0, -1).join('_') });
    const thing = thingOf(word);
    const named = thing && find(OWN[thing]?.texts ?? [], 'name', true);
    return named && this.settled({ ...named, role: base }, thing);
  }

  /** What the record itself is called. */
  private title(column: string): Value | undefined {
    // A line of an invoice has no name but what it says it is for.
    const named =
      /^((common|display|nick|official|preferred|short)_?name|headline|label|name|subject|title|topic)$/;
    const line = column === 'description' && GOODS.includes(this.own!) && !this.has(/name|title/);
    if (!named.test(column) && !line) return undefined;
    if (column === 'subject' && isTaught(this.noun)) return just(titled('subject')!.text);
    // Whoever wrote in, and how to reach them.
    if (column === 'name' && isWrittenIn(this.noun) && this.has(/^(email|mobile|phone)(_|$)/))
      return { text: '@.name', of: 'person', role: '', alone: 'faker.personName()' };
    if (this.isRentedUnit()) return just('`وحدة ${n}`');
    // An ad with bedrooms is of a home.
    const title = this.own && !thingCalled(this.noun) ? undefined : titled(this.noun);
    // A message is no subject of itself.
    if (title && !(/^(subject|topic)$/.test(column) && title.text === 'faker.message()'))
      return this.settled({ ...title, role: '' });
    const what = line || column.endsWith('name') ? 'name' : column;
    const own = this.own && find(OWN[this.own]?.texts ?? [], what, true);
    if (own) return this.settled(own, this.own);
    if (column === 'headline') return just('faker.headline()');
    if (/^label$|name$/.test(column)) return { ...BRANDED, role: '' };
    return just('faker.title()');
  }

  /** A number the record is known by (`INV-0012`), or another's it names (`POL-4821`). */
  private code(column: string): Value | undefined {
    const said = /^(?:(.+)_)?(code|key|no|number|ref|reference|sku|slug)$/.exec(column);
    if (!said) return undefined;
    const [, role = '', kind] = said;
    if (kind === 'key' || kind === 'slug') return just(`\`${this.noun}-\${n}\``);
    const own = role === '' || role === this.noun;
    const which = own && numberOf(this.noun);
    if (which) return just(`String(${which})`);
    // A coupon's `code` is a `coupon_code`.
    const known = own && find(STRINGS, `${this.noun}_${column}`, true);
    if (known) return this.settled(known);
    const letters = (own ? this.noun : lastWord(role)).slice(0, 3).toUpperCase();
    return just(
      own ? `\`${letters}-\${String(n).padStart(4, '0')}\`` : `\`${letters}-\${faker.digits(4)}\``,
    );
  }

  private textOf(f: Column): Value {
    if (f.column === 'search_text') return just(SEARCHED);
    const long = f.type === 'text';
    const column = f.column.replace(IN_ARABIC, '');
    if (isEnglish(column)) return this.inEnglish(f, column.replace(IN_ENGLISH, ''));
    const rules = [
      ...(isChild(this.noun) ? OF_CHILDREN : []),
      ...(this.called.some(isLeave) ? OF_LEAVES : []),
      ...(this.noun === 'player' ? OF_PLAYERS : []),
      ...(isMessage(this.noun) ? OF_MESSAGES : []),
      ...(this.has(/^(rating|score|stars)$/) ? RATED : []),
      ...(long ? TEXTS : []),
      ...STRINGS,
    ];
    const own = OWN[this.own!]?.texts ?? [];
    const settle = (value: Value | undefined, thing?: Thing) => value && this.settled(value, thing);
    const known =
      this.title(column) ??
      settle(find(own, column, true), this.own) ??
      settle(find(rules, column, true)) ??
      this.ofNamed('texts', rules, column) ??
      settle(find(rules, column)) ??
      (long ? undefined : this.nameOf(column)) ??
      // A pilgrim's `group_name` is not the pilgrim's.
      (/_(label|name|title)$/.test(column) ? undefined : settle(find(own, column), this.own)) ??
      (long ? undefined : this.code(column));
    if (known) return this.asCalled(column, known);
    if (column.endsWith('_id')) return guess('faker.uuid()');
    return guess(long ? 'faker.paragraph()' : 'faker.brand()');
  }

  /**
   * What `column` is given, in English: `product.nameEn` for `product.name`, `Wahat Alnada Project`
   * for «مشروع واحة الندى», `Dammam Branch` for «فرع الدمام», `Incoming` for «وارد».
   */
  private inEnglish(f: Column, column: string): Value {
    const { alone, ...arabic } = this.textOf({ ...f, column });
    const { text, of } = arabic;
    const what = this.kindIn(column);
    if (isSpoken(text))
      return { ...arabic, text: `englishOf(${text})`, alone: alone && `englishOf(${alone})` };
    const words = /^(faker\.pick\(\[|')/.test(text) && saidInEnglish(text);
    if (words) return just(words);
    const read = [...text.matchAll(/@\.(\w+)/g)].map(([, said]) => said!);
    const both = of !== 'file' && read.every(isInBoth);
    const latin = text
      .replace(/@\.(\w+)/g, '@.$1En')
      .replaceAll('،', ',')
      .replace(/^`شمال /, '`North ')
      // What it is comes after its name, but before its number.
      .replace(/^`[ء-ي ]+ (\$\{@[^}]+\})`$/, `\`$1 ${what}\``)
      .replace(/^`[ء-ي ]+ (\$\{[^}]+\})`$/, `\`${what} $1\``);
    const said = both && !/[ء-ي]/.test(latin) && !/^faker\./.test(latin);
    return said ? { ...arabic, text: latin } : guess(`\`${what} \${n}\``);
  }

  /** What a column names, in English: `Branch` for `branch_name`, and for the `name` of a branch. */
  private kindIn(column: string): string {
    const named = lastWord(column.replace(/(^|_)(label|name|title)$/, ''));
    const word = named || this.noun;
    const model = named ? word[0]!.toUpperCase() + word.slice(1) : this.n.model;
    return PLACES_OF_WORK[word]?.[1] ?? model.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  }

  /** «عيادة واحة الندى»: a clinic, a restaurant or a school says what it is before its name. */
  private asCalled(column: string, value: Value): Value {
    const [ar] = PLACES_OF_WORK[value.role ? lastWord(value.role) : this.noun] ?? [];
    const whole = value.of === 'company' && value.text === '@.name';
    if (!ar || !whole || column.endsWith('legal_name')) return value;
    return { ...value, text: `\`${ar} \${@.brand}\``, alone: `\`${ar} \${faker.brand()}\`` };
  }

  private numberOf(column: string, any: readonly Rule[]): Value | undefined {
    const own = OWN[this.own!]?.numbers ?? [];
    const ofFile = this.has(/(^|_)(file_name|mime(_type)?)$/);
    const rules = ofFile ? [...OF_FILES, ...any] : any;
    const mine = (whole: boolean) => {
      const found = find(own, column, whole);
      return found && this.settled(found, this.own);
    };
    const said = find(rules, column);
    return (
      mine(true) ??
      this.ofNamed('numbers', rules, column) ??
      mine(false) ??
      (said && this.settled(said))
    );
  }

  private moneyOf(column: string): Value | undefined {
    const before = column === 'amount' && this.has(/^(grand_)?total(_amount)?$/);
    return this.numberOf(before ? 'subtotal' : column, MONEY);
  }

  /** Told in days, or something people are away for: a leave, a stay. */
  private lastsDays(day: boolean): boolean {
    return (
      (day && this.called.some(isStay)) ||
      this.has(/(^|_)(days|nights)(_count)?$/, 'int') ||
      this.has(/^returns?(_(at|date|day|on|time))?$/)
    );
  }
  /** What people are at from the morning to the afternoon. */
  private isWorkday(): boolean {
    if (this.called.some(isStay)) return false;
    return this.called.some(isWorkday) || this.has(/^(check|clock)_?in(_at|_time)?$/, 'datetime');
  }
  /** What has hours: they are behind it when it has happened. */
  get isPast(): boolean {
    const done = (f: Column) => !f.optional && /^completed(_|$)/.test(f.column);
    return (
      hasHappened(this.noun) ||
      this.has(/(^|_)(start|end|finish)ed(_[a-z]+)?$/) ||
      this.fields.some(done)
    );
  }

  /** The two ends of something: a year, a day at work, some nights, or an hour or two. */
  private endOf({ column, type }: Column): Value | undefined {
    const day = type === 'date';
    /** A date as it is, and at an hour (UTC) where the column has one. */
    const at = (value: Value | undefined, hour: (text: string) => string) => {
      const instant = (text: string) => `new Date(\`\${${text}}T${hour(text)}:00:00.000Z\`)`;
      if (!value || day) return value;
      return { ...value, text: instant(value.text), alone: value.alone && instant(value.alone) };
    };
    if (lastsYear(this.noun)) {
      const year = find(YEAR, column);
      if (year) return at(year, () => '06');
    }
    if (day || this.called.some(isStay)) {
      const away = this.called.some(isTrip) ? [...LEAVE, ...TRIP] : [...LEAVE, ...VISIT];
      const some = find(this.lastsDays(day) ? away : STAY, column);
      // In at three in the afternoon and out at noon, in Riyadh.
      if (some) return at(some, (text) => (text === '@' ? '12' : '09'));
    }
    const itself = new RegExp(`^(${this.called.at(-1)}_|work_)?(date|day)$`).test(column);
    if (this.isWorkday()) {
      if (day && itself) return { text: '@', of: 'day', role: '' };
      const hour = day ? undefined : find(WORKDAY, column);
      if (hour) return hour;
    }
    if (lastsWeeks(this.noun)) return undefined;
    // What was due at an hour is done by the end of it.
    if (/^completed(_(at|on))?$/.test(column) && !day)
      return this.has(/^(appointment|scheduled|visit)(_|$)/, 'datetime')
        ? { text: '@.endsAt', of: 'appointment', role: '' }
        : undefined;
    if (!day) return find(HOURS, column);
    // The day of a session is the day it starts on.
    const hours = this.fields.some((f) => f.type === 'datetime' && find(HOURS, f.column));
    return itself && hours
      ? { text: 'businessToday(@.startsAt)', of: 'appointment', role: '' }
      : undefined;
  }

  private dateOf(f: Column): Value {
    const day = f.type === 'date';
    const said = (what: string) => endsIn(what, f.column);
    const between = (from: number, to: number) =>
      just(day ? `faker.date(today, ${from}, ${to})` : `faker.instant(now, ${from}, ${to})`);
    if (said(BIRTHDAYS)) {
      const born = `faker.birthDate(today${isChild(this.noun) ? ', 6, 17' : ''})`;
      return just(day ? born : `new Date(${born})`);
    }
    const end = this.endOf(f);
    if (end) return this.settled(end);
    if (said(LONG_AGO)) return between(-2000, -130);
    if (said(BEGAN)) return between(-120, -16);
    if (f.column === 'at' || said(DONE) || (hasHappened(this.noun) && said('date|day|time')))
      return between(this.has(new RegExp(`(^|_)(${BEGAN})$`)) ? -15 : -120, 0);
    return { ...between(-15, 60), guess: true };
  }

  /** Of an exam: 85, out of a hundred. */
  private gradeOf(column: string): Value | undefined {
    const taught = isTaught(this.noun) || this.has(/(^|_)student(_|$)/);
    const grade = taught ? find(OF_EXAMS, column) : undefined;
    return grade && this.settled(grade);
  }

  /** A number with a fraction: money in riyals, a place on the map, stars. */
  private decimalOf(column: string, below = Infinity): Value {
    const address = /^(?:.+_)?(lat|lng|lon)(gitude|itude)?$/.exec(column)?.[1];
    if (address)
      return this.settled({
        text: address === 'lat' ? '@.lat' : '@.lng',
        of: 'address',
        role: column.replace(/(^|_)l(at|ng|on)[a-z]*$/, ''),
      });
    if (/(^|_)(average|rating|score|stars)$/.test(column)) return just('faker.decimal(3, 5, 1)');
    const money = this.moneyOf(column);
    // A `rate` that ends at 99.99 is no price.
    if (money && below > 100_000) {
      const riyals = (text: string) => `(${text}) / 100`;
      const { text, alone } = money;
      return { ...money, text: riyals(text), alone: alone && riyals(alone) };
    }
    const number = this.numberOf(column, INTS);
    return number && (below === Infinity || mostOf(number) < below)
      ? number
      : guess(`faker.decimal(0, ${Math.min(below, 100) - 1})`);
  }

  /** A whole number, a sum of money included when the column has room for one. */
  private intOf(column: string, below?: number): Value {
    // A room's and a table's, not a hall's.
    if (/^(capacity|seats)$/.test(column) && numberOf(this.noun)) return just('faker.int(1, 8)');
    const number = this.numberOf(column, INTS);
    if (number && (!below || mostOf(number) < below)) return number;
    return (below ? undefined : this.moneyOf(column)) ?? guess('faker.int(1, 100)');
  }

  valueOf(f: Column): Value {
    // `price_halalas` is a price, `weight_kg` a weight.
    const bare = f.column.replace(
      /_(in_)?(cents?|halalas?|riyals?|sar|cm|gb|grams?|kg|km|m2|mb|met(er|re)s?|mm|sqm)$/,
      '',
    );
    const number = measured(bare);
    switch (f.type) {
      case 'string':
      case 'text':
        return this.textOf(f);
      case 'mobile': {
        // Whoever's it is: `phone`, `contact_phone_number`, `guardian`.
        const role = f.column.replace(/(^|_)(mobile|phone|tel|whatsapp)(_number|_no)?$/, '');
        return this.settled({ text: '@.mobile', of: 'person', role, alone: 'faker.mobile()' });
      }
      case 'int':
        return this.gradeOf(bare) ?? this.intOf(number, f.below);
      case 'bigint':
        return this.moneyOf(number) ?? this.numberOf(number, INTS) ?? guess('faker.int(1, 100)');
      case 'money':
        return this.moneyOf(number) ?? guess('faker.money(100, 5000)');
      case 'decimal':
        return this.gradeOf(bare) ?? this.decimalOf(number, f.below);
      case 'boolean':
        return find(BOOLEANS, f.column) ?? guess('faker.boolean()');
      case 'date':
      case 'datetime':
        return this.dateOf(f);
      case 'time': {
        const said = /(hour|time)$/.test(bare) ? bare : `${bare.replace(/_at$/, '')}_time`;
        return just(`new Date(\`1970-01-01T\${${find(STRINGS, said)!.text}}:00.000Z\`)`);
      }
      case 'enum': {
        const any = `faker.pick(${f.enumConst})`;
        const said = (value: string) => f.values!.find((v) => v.toLowerCase() === value);
        const [male, female] = [said('male'), said('female')];
        if (!/(^|_)(gender|sex)$/.test(f.column) || !male || !female || f.values!.length > 2)
          return just(any);
        // `MALE`, by the type's own name for it: a text of the same letters is any text.
        const type = enumIn(f);
        return this.settled({
          text:
            male === 'male' && female === 'female'
              ? '@.gender'
              : `@.gender === 'male' ? ${type}.${male} : ${type}.${female}`,
          of: 'person',
          role: f.column.replace(/_?(gender|sex)$/, ''),
          alone: any,
        });
      }
      case 'json':
        return guess('{}');
      default:
        return guess('faker.uuid()');
    }
  }
}

/** The seed's places, by table: what a city's row tells of each (`prisma/demo/places.ts`). */
const PLACES: Readonly<Record<string, string>> = {
  cities: '@.id',
  governorates: '@.governorateId',
  regions: '@.regionId',
  countries: '@.countryId',
};
export const isPlace = (ref: Ref) => ref.table in PLACES;

/** A ref to one of them: the place the record is in, unless its name says another (`toCityId`). */
function placeOf({ field, table }: Ref): Value {
  const country = table === 'countries';
  const said = /^(?:(.+)_)?(?:city|country|governorate|region)_id$/.exec(field.column);
  // `nationality_id` is somebody's.
  if (country && !said) return just('places.country(faker).id');
  return {
    text: PLACES[table]!,
    of: 'city',
    role: said ? (said[1] ?? '') : field.column.replace(/_id$/, ''),
    ...(country && { alone: 'places.country(faker).id' }),
  };
}

/** Which one each column reads: the row's own, one a column names, or one more. */
function groupsOf(values: readonly Value[], own?: Thing): Group[] {
  return (Object.keys(THINGS) as Thing[]).flatMap((thing) => {
    const byRole = new Map<string, Value[]>();
    for (const value of values.filter((v) => v.of === thing))
      byRole.set(value.role, [...(byRole.get(value.role) ?? []), value]);
    /** The row's own first, then those that columns name, then what does not say whose it is. */
    const order = (role: string) => {
      if (role === '') return own === thing ? 0 : 2;
      return thingOf(lastWord(role)) === thing ? 1 : 3;
    };
    const groups: Group[] = [];
    for (const [role, read] of [...byRole].sort(([a], [b]) => order(a) - order(b))) {
      const [first] = groups;
      // `phone` beside `customer_name` is the customer's; a second `city` is another place.
      const again = first && read.some((v) => first.values.some((w) => w.text === v.text));
      if (first && order(role) > 1 && !again) {
        first.values.push(...read);
        continue;
      }
      const name = role === '' ? thing : order(role) === 1 ? role : `${role}_${thing}`;
      groups.push({
        thing,
        role,
        values: read,
        name: camel(name),
        made: THINGS[thing],
        needed: false,
      });
    }
    return groups;
  });
}

/** Things made of others: an address in the row's city, a total of its price and its quantity. */
function relate(groups: readonly Group[], past: boolean, placed: ReadonlySet<Value>): void {
  const all = (thing: Thing) => groups.filter((g) => g.thing === thing);
  const cities = all('city');
  for (const city of cities)
    if (city.values.some((v) => placed.has(v))) city.made = 'places.city(faker)';
  const addresses = all('address');
  for (const address of addresses) {
    const city =
      cities.find((c) => c.role === address.role) ??
      (address === addresses[0] ? cities[0] : undefined);
    if (!city) continue;
    city.needed = true;
    address.made = `faker.address(${city.name})`;
  }
  const [address] = addresses;
  const [property] = all('property');
  if (address && property) {
    address.needed = true;
    property.made = `faker.property(${address.name})`;
  }
  if (past) for (const hours of all('appointment')) hours.made = 'faker.appointment(now, -60, -1)';
  const [days] = all('days');
  const [from] = all('from');
  if (days && from) {
    days.needed = true;
    for (const value of from.values)
      value.text = value.text.replace('1, 7', `${days.name}, ${days.name}`);
  }
  const sold = groups.find((g) => [...GOODS, 'price'].includes(g.thing) && !g.role.includes('_'));
  const many = all('quantity')[0] ?? days;
  const [total] = all('total');
  if (sold && many && total) {
    sold.needed = many.needed = true;
    total.made = `${sold.name}${sold.thing === 'price' ? '' : '.price'} * ${many.name}`;
  }
}

/** What a row is made of: the lines before it, and its own (`name: person.name,`). */
export interface Row {
  first: string[];
  row: string[];
  /** The columns left empty: they may be, and nothing says what they hold. */
  left: string[];
}

/** A value that may be left empty: seven times in ten it is there, and once where it is rare. */
const maybe = (f: Column, value: string) =>
  isRare(f) ? `faker.maybe(() => ${value}, 0.1)` : `faker.maybe(() => ${value})`;

/**
 * The made-up row of a table: every column but the refs, and with `refs` (to the seed's places)
 * those too, so an address is in the city its record points at. With `strict`, a column nothing
 * says what it holds is left empty, or to its default, where it can be.
 */
export function rowOf(
  n: Names,
  fields: readonly Column[],
  refs: readonly Ref[],
  strict = false,
): Row {
  const table = new Table(n, fields);
  const values = new Map<Column, Value>();
  const placed = new Set<Value>();
  const left: string[] = [];
  /** Whoever a column named last: a `relation` is the guardian's, not the student's. */
  let other = '';
  for (const field of fields) {
    const ref = refs.find((r) => r.field === field);
    if (ref) {
      const value = placeOf(ref);
      placed.add(value);
      values.set(field, value);
      continue;
    }
    if (field.type === 'ref') continue;
    const value = table.valueOf(field);
    if (strict && value.guess && (field.optional || field.preset)) {
      if (!field.preset) left.push(field.name);
      continue;
    }
    if (value.of === 'person' && value.role && thingOf(lastWord(value.role)) === 'person')
      other = value.role;
    const related = value.text.startsWith('faker.relation(') && !value.role;
    values.set(field, related ? { ...value, role: other } : value);
  }
  const groups = groupsOf([...values.values()], table.own);
  relate(groups, table.isPast, placed);
  const isMade = (g: Group) =>
    g.needed || g.values.length > 1 || g.values.some((v) => v.text.split('@').length > 2);
  const written = (value: Value) => {
    const group = groups.find((g) => g.values.includes(value));
    if (!group) return value.text;
    if (isMade(group)) return value.text.replaceAll('@', group.name);
    return value.alone ?? value.text.replace('@', group.made);
  };
  const first = groups.filter(isMade).map((g) => `const ${g.name} = ${g.made};`);
  const texts = new Map([...values].map(([field, value]) => [field, written(value)]));
  const told = agree(first, texts);
  /** As the table keeps it. */
  const kept = (f: Column, text: string) => {
    if (f.stored) return f.stored(text);
    if (f.type === 'bigint') return `BigInt(${text})`;
    if (f.type === 'decimal' || f.type === 'json' || f.type === 'time') return text;
    return spec(f as Field).toDb?.(text) ?? text;
  };
  return {
    first,
    row: [...texts].map(([field, text]) => {
      const stored = kept(field, text);
      const when = told.get(field);
      const open = when ? `${when} ? ${stored} : null` : maybe(field, stored);
      const value = field.optional && when !== '' ? open : stored;
      return value === field.name ? `${field.name},` : `${field.name}: ${value},`;
    }),
    left,
  };
}
