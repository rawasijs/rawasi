import { addCivilDays, businessInstant, businessToday, type NationalAddress } from '@rawasi/shared';
import { COUNTRIES, SAUDI_CITIES, SAUDI_REGIONS, type City, type Country } from './places';
import { SeededRandom } from './random';
import { DISTRICTS, LARGE_CITIES, POSTAL_ZONES, STREETS } from './words/addresses';
import { ACTIVITIES, COMPANY_FIRST, COMPANY_KINDS, COMPANY_SECOND } from './words/companies';
import { FAMILY_NAMES, FEMALE_NAMES, MALE_NAMES } from './words/names';
import { PRODUCTS } from './words/products';
import { NOTES, SENTENCES, TITLES } from './words/texts';
import { COMMON_COUNTRIES, DEPARTMENTS, JOB_TITLES } from './words/work';

export type Gender = 'male' | 'female';

/** A made-up person: `ArabicFaker.person()`. */
export interface Person {
  gender: Gender;
  /** «نورة عبدالله القحطاني»: the first name, the father's and the family's. */
  name: string;
  firstName: string;
  familyName: string;
  /** `Noura Alqahtani` */
  nameEn: string;
  /** At `example.com`, which no message ever reaches; one of its own. */
  email: string;
  /** `+96652…`, one of its own: see `ArabicFaker.mobile`. */
  mobile: string;
}

/** A made-up company: `ArabicFaker.company()`. */
export interface Company {
  /** «شركة واحة الندى للمقاولات»; one of its own. */
  name: string;
  /** `Wahat Alnada Contracting Company` */
  nameEn: string;
  /** «المقاولات» */
  activity: string;
  /** Ten digits, as a commercial registration number (السجل التجاري) is written. */
  crNumber: string;
  /** Fifteen digits, as a VAT registration number (الرقم الضريبي) is written. */
  vatNumber: string;
}

/** A national address in a real city, on a street and in a district most cities have. */
export interface Address extends NationalAddress {
  additionalNumber: string;
  /** «منطقة الرياض» */
  region: string;
  /** Within a few kilometres of the city's middle. */
  lat: number;
  lng: number;
}

/** A made-up product: `ArabicFaker.product()`. */
export interface Product {
  /** «كرسي مكتبي» */
  name: string;
  /** «أثاث مكتبي» */
  category: string;
  /** In halalas, what such a thing costs. */
  price: number;
}

/** A made-up appointment, a visit or a meeting: `ArabicFaker.appointment()`. */
export interface Appointment {
  /** On a quarter of an hour, between eight in the morning and nine at night in Riyadh. */
  startsAt: Date;
  /** Half an hour to three hours after it. */
  endsAt: Date;
  /** How long it takes. */
  minutes: number;
}

const HALALAS = 100;
const DAY = 86_400_000;
const MINUTE = 60_000;

/** Every two words a company, a brand or a building can be called by: «واحة الندى». */
const BRANDS = COMPANY_FIRST.flatMap((first) =>
  COMPANY_SECOND.map((second) => [first, second] as const),
);

/** The digit that makes ten digits pass Luhn, as national IDs and Iqamas do. */
function checkDigit(nine: string): number {
  let sum = 0;
  for (let i = 0; i < nine.length; i++) {
    const value = Number(nine[i]) * (i % 2 === 0 ? 2 : 1);
    sum += value > 9 ? value - 9 : value;
  }
  return (10 - (sum % 10)) % 10;
}

/** An IBAN's two check digits (ISO 13616): S is 28, A is 10. */
function ibanCheck(account: string): string {
  let remainder = 0;
  for (const digit of `${account}281000`) remainder = (remainder * 10 + Number(digit)) % 97;
  return String(98 - remainder).padStart(2, '0');
}

/** What a company is for, as its name says it: «المقاولات» → «للمقاولات». */
function forActivity(activity: string): string {
  return activity.startsWith('ال') ? `لل${activity.slice(2)}` : `ل${activity}`;
}

/**
 * Made-up data in Arabic, for filling a database while an app is built and for tests: people,
 * companies, addresses, numbers, products and texts that read as real ones do.
 *
 *   const fake = new ArabicFaker('customers');
 *   fake.person().name; // «عبدالمجيد سالم الحربي»
 *
 * The same seed gives the same data every time (with the same version of this package). What must
 * be one of its own in a table (emails, mobiles, IDs, company names…) never repeats in one faker,
 * products, titles and texts repeat only once all have been given, and nothing in it can reach a
 * real person: emails are at `example.com`, mobiles start with a prefix no operator has, and
 * accounts are at a bank that does not exist.
 */
export class ArabicFaker extends SeededRandom {
  private readonly used = new Set<string>();
  private readonly turns = new Map<readonly unknown[], unknown[]>();

  /** What `make` gives, made again until it is one this faker has not given. */
  private unique(kind: string, make: () => string): string {
    for (let tries = 0; tries < 10_000; tries++) {
      const value = make();
      if (this.used.has(`${kind}:${value}`)) continue;
      this.used.add(`${kind}:${value}`);
      return value;
    }
    throw new RangeError(`No ${kind} is left that this faker has not given already`);
  }

  /** One of `list`, none of it twice before all of it was given: a short list repeats itself less. */
  private turn<T>(list: readonly T[]): T {
    let left = this.turns.get(list) as T[] | undefined;
    if (!left?.length) {
      left = this.sample(list, list.length);
      this.turns.set(list, left);
    }
    return left.pop()!;
  }

  /** `count` of what `make` gives: `fake.times(20, () => fake.person())`. */
  times<T>(count: number, make: (index: number) => T): T[] {
    return Array.from({ length: count }, (_, i) => make(i));
  }

  /** `times`, none of them twice: `fake.distinct(3, () => fake.department())`. */
  distinct<T>(count: number, make: () => T): T[] {
    const made = new Set<T>();
    for (let tries = 0; made.size < count; tries++) {
      if (tries === 10_000) throw new RangeError(`There are not ${count} different ones to give`);
      made.add(make());
    }
    return [...made];
  }

  /** What `make` gives, or null `1 - chance` of the time: for a field that may be empty. */
  maybe<T>(make: () => T, chance = 0.7): T | null {
    return this.boolean(chance) ? make() : null;
  }

  /** A person: their name in Arabic and in English, an email and a mobile of their own. */
  person(gender: Gender = this.boolean() ? 'male' : 'female'): Person {
    const [firstName, firstEn] = this.pick(gender === 'male' ? MALE_NAMES : FEMALE_NAMES);
    const [father] = this.pick(MALE_NAMES.filter(([name]) => name !== firstName));
    const [familyName, familyEn] = this.pick(FAMILY_NAMES);
    const nameEn = `${firstEn} ${familyEn}`;
    return {
      gender,
      name: `${firstName} ${father} ${familyName}`,
      firstName,
      familyName,
      nameEn,
      email: this.email(nameEn),
      mobile: this.mobile(),
    };
  }

  /** A person's name: «نورة عبدالله القحطاني». */
  personName(gender?: Gender): string {
    return this.person(gender).name;
  }

  /**
   * An email address of its own, from a name in English letters when given: `noura.alqahtani@…`.
   * At `example.com`, kept for examples (RFC 2606): what is sent there reaches nobody.
   */
  email(nameEn = `${this.pick(MALE_NAMES)[1]} ${this.pick(FAMILY_NAMES)[1]}`): string {
    const user = nameEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.|\.$/g, '');
    let taken = 0;
    return this.unique('email', () => {
      taken++;
      return `${user || 'user'}${taken > 1 ? taken : ''}@example.com`;
    });
  }

  /**
   * A Saudi mobile of its own, as it is stored: `+96652…`. 052 is no operator's (in the numbering
   * metadata of libphonenumber, 2026), so a message sent to one by mistake reaches nobody.
   */
  mobile(): string {
    return this.unique('mobile', () => `+96652${this.digits(7)}`);
  }

  /** A national ID (1…), or a resident's Iqama (2…), of its own, its check digit right. */
  nationalId(kind: 'citizen' | 'resident' = 'citizen'): string {
    return this.unique('id', () => {
      const nine = `${kind === 'citizen' ? 19 : 29}${this.digits(7)}`;
      return `${nine}${checkDigit(nine)}`;
    });
  }

  /** A Saudi IBAN of its own, its check digits right, at bank 00, which is no bank's. */
  iban(): string {
    return this.unique('iban', () => {
      const account = `00${this.digits(18)}`;
      return `SA${ibanCheck(account)}${account}`;
    });
  }

  /** A commercial registration number (السجل التجاري) of its own: ten digits. */
  crNumber(): string {
    return this.unique('cr', () => `9${this.digits(9)}`);
  }

  /** A VAT registration number (الرقم الضريبي) of its own: fifteen digits, the first and last 3. */
  vatNumber(): string {
    return this.unique('vat', () => `39${this.digits(8)}00003`);
  }

  /** What a brand, a project or a building is called: «واحة الندى». */
  brand(): string {
    const [first, second] = this.turn(BRANDS);
    return `${first[0]} ${second[0]}`;
  }

  /** A company: its name in Arabic and in English, what it does and its registration numbers. */
  company(): Company {
    let nameEn = '';
    let activity = '';
    const name = this.unique('company', () => {
      const [first, second] = this.turn(BRANDS);
      const [kind, kindEn] = this.pick(COMPANY_KINDS);
      const [does, doesEn] = this.pick(ACTIVITIES);
      activity = does;
      nameEn = `${first[1]} ${second[1]} ${doesEn} ${kindEn}`;
      return `${kind} ${first[0]} ${second[0]} ${forActivity(does)}`;
    });
    return { name, nameEn, activity, crNumber: this.crNumber(), vatNumber: this.vatNumber() };
  }

  /**
   * A Saudi city, one of the large ones three times in four. One of `among` when given: a region's,
   * or a table's own rows, with what else each has: `fake.city(rows).id`.
   */
  city(): City;
  city<C extends City>(among: readonly C[]): C;
  city(among: readonly City[] = SAUDI_CITIES): City {
    const large = among.filter((c) => LARGE_CITIES.includes(c.code));
    return this.pick(large.length > 0 && this.boolean(0.75) ? large : among);
  }

  /** A national address (العنوان الوطني), in `city` when given. */
  address(city: City = this.city()): Address {
    /** About three kilometres either way. */
    const near = (degrees: number) =>
      Math.round((degrees + this.int(-300, 300) / 10_000) * 10_000) / 10_000;
    return {
      buildingNumber: String(this.int(2000, 8999)),
      street: this.pick(STREETS),
      district: this.pick(DISTRICTS),
      city: city.name,
      postalCode: `${POSTAL_ZONES[city.region]}${this.digits(4)}`,
      additionalNumber: String(this.int(2000, 8999)),
      region: SAUDI_REGIONS.find((r) => r.code === city.region)!.name,
      lat: near(city.lat),
      lng: near(city.lng),
    };
  }

  /**
   * A country people in the Kingdom come from: Saudi Arabia half the time. One of `among` when
   * given, as `city` takes it.
   */
  country(): Country;
  country<C extends Country>(among: readonly C[]): C;
  country(among: readonly Country[] = COUNTRIES): Country {
    const home = among.find((c) => c.code === 'SA');
    if (home && this.boolean()) return home;
    const common = among.filter((c) => COMMON_COUNTRIES.includes(c.code));
    return this.pick(common.length > 0 ? common : among);
  }

  /** «سعودي», or «سعودية» for a woman: Saudi half the time. */
  nationality(gender: Gender = 'male'): string {
    const nationality = this.country().nationality!;
    return gender === 'male' ? nationality : `${nationality}ة`;
  }

  /** What someone does: «محاسب», or «محاسبة» for a woman. */
  jobTitle(gender: Gender = 'male'): string {
    const [male, female] = this.pick(JOB_TITLES);
    return gender === 'male' ? male : female;
  }

  /** «الموارد البشرية» */
  department(): string {
    return this.turn(DEPARTMENTS);
  }

  /** Something sold: its name, its kind and what it costs. */
  product(): Product {
    const [name, category, from, to] = this.turn(PRODUCTS);
    return { name, category, price: this.money(from, to) };
  }

  /** What a task, a request or a ticket is called: «متابعة عرض السعر». */
  title(): string {
    return this.turn(TITLES);
  }

  /** A line about a customer, an order or a task: «يفضّل التواصل مساءً». */
  note(): string {
    return this.turn(NOTES);
  }

  /** A sentence that stands on its own. */
  sentence(): string {
    return this.turn(SENTENCES);
  }

  /** A few sentences (three unless told), none of them twice. */
  paragraph(sentences = 3): string {
    return this.sample(SENTENCES, sentences).join(' ');
  }

  /** An amount in halalas, from `from` riyals to `to`, without a fraction of a riyal. */
  money(from: number, to: number): number {
    return this.int(from, to) * HALALAS;
  }

  /**
   * A civil date (`YYYY-MM-DD`) from `from` days after `today` to `to` days after it, either
   * included; before it, when negative: `fake.date(today, -30, 0)` is in the last month.
   */
  date(today: string, from: number, to: number): string {
    return addCivilDays(today, this.int(from, to));
  }

  /** An instant between `from` and `to` days after `now`; before it, when negative. */
  instant(now: Date, from: number, to: number): Date {
    return new Date(now.getTime() + Math.round((from + this.next() * (to - from)) * DAY));
  }

  /**
   * When people meet, from `from` days after `now` to `to` days after it, either included: at an
   * hour of the day in Riyadh they would.
   */
  appointment(now: Date, from: number, to: number): Appointment {
    const day = this.date(businessToday(now), from, to);
    const at = this.int(8 * 4, 21 * 4) * 15;
    const time = [Math.floor(at / 60), at % 60].map((n) => String(n).padStart(2, '0')).join(':');
    const startsAt = new Date(businessInstant(day, time));
    const minutes = this.int(2, 12) * 15;
    return { startsAt, endsAt: new Date(startsAt.getTime() + minutes * MINUTE), minutes };
  }
}
