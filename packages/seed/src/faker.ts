import {
  addCivilDays,
  addCivilMonths,
  businessInstant,
  businessToday,
  civilDaysBetween,
  type NationalAddress,
} from '@rawasi/shared';
import { barcodeDigit, ibanDigits, luhnDigit } from './checks';
import { englishOf } from './english';
import {
  COUNTRIES,
  SAUDI_CITIES,
  SAUDI_GOVERNORATES,
  SAUDI_REGIONS,
  type City,
  type Country,
} from './places';
import { SeededRandom, type Several } from './random';
import { DISTRICTS, LARGE_CITIES, POSTAL_ZONES, STREETS } from './words/addresses';
import { BANKS } from './words/banks';
import { ACTIVITIES, BRANDS, COMPANY_KINDS } from './words/companies';
import { COURSE_KINDS, COURSES } from './words/courses';
import { DISH_KINDS, DISHES } from './words/dishes';
import { FAMILY_NAMES, FEMALE_NAMES, MALE_NAMES } from './words/names';
import { GUARDIANS, MAJORS, QUALIFICATIONS, RELATIONS, SPECIALTIES } from './words/people';
import { PRODUCT_KINDS, PRODUCTS } from './words/products';
import { PROPERTIES } from './words/properties';
import { SERVICE_KINDS, SERVICES } from './words/services';
import {
  DESCRIPTIONS,
  EVENTS,
  HEADLINES,
  MESSAGES,
  NOTES,
  QUESTIONS,
  REVIEWS,
  SENTENCES,
  TITLES,
} from './words/texts';
import {
  CAR_COLORS,
  COLORS,
  FILES,
  MIME_TYPES,
  TAGS,
  TILES,
  UNITS,
  USER_AGENTS,
} from './words/things';
import { PLATE_LETTERS, PLATE_WORDS, VEHICLE_KINDS, VEHICLES } from './words/vehicles';
import { COMMON_COUNTRIES, DEPARTMENTS, JOBS, womansNationality } from './words/work';

export type Gender = 'male' | 'female';

/** A made-up person: `ArabicFaker.person()`. */
export interface Person {
  gender: Gender;
  /** «نورة عبدالله القحطاني»: the first name, the father's and the family's. */
  name: string;
  /** «نورة عبدالله سالم القحطاني»: with the grandfather's, as an ID has it. */
  fullName: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  /** `Noura Alqahtani`: the first name and the family's, as a card or an account has it. */
  nameEn: string;
  /** `Noura Abdullah Salem Alqahtani`: the four, as a passport has them. */
  fullNameEn: string;
  firstNameEn: string;
  fatherNameEn: string;
  grandfatherNameEn: string;
  familyNameEn: string;
  /** `noura.alqahtani`: one of its own, as the email's is. */
  username: string;
  /** At `example.com`, which no message ever reaches; one of its own. */
  email: string;
  /** `+96652…`, one of its own: see `ArabicFaker.mobile`. */
  mobile: string;
}

/** What someone does, and where: `ArabicFaker.job()`. */
export interface Job {
  /** «محاسبة» */
  title: string;
  /** `Accountant` */
  titleEn: string;
  /** «المالية» */
  department: string;
  /** `Finance` */
  departmentEn: string;
}

/** A made-up company: `ArabicFaker.company()`. */
export interface Company {
  /** «شركة واحة الندى للمقاولات»; one of its own. */
  name: string;
  /** `Wahat Alnada Contracting Company` */
  nameEn: string;
  /** «واحة الندى»: what people call it. */
  brand: string;
  /** `Wahat Alnada` */
  brandEn: string;
  /** «المقاولات» */
  activity: string;
  /** `Contracting` */
  activityEn: string;
  /** Ten digits, as a commercial registration number (السجل التجاري) is written. */
  crNumber: string;
  /** Fifteen digits, as a VAT registration number (الرقم الضريبي) is written. */
  vatNumber: string;
  /** `info@wahat-alnada.example.com`; one of its own. */
  email: string;
  /** `+96610…`, one of its own: see `ArabicFaker.landline`. */
  phone: string;
  /** `https://wahat-alnada.example.com`; one of its own. */
  website: string;
}

/** A national address in a real city, on a street and in a district most cities have. */
export interface Address extends NationalAddress {
  additionalNumber: string;
  shortAddress: string;
  /** «الدرعية» */
  governorate: string;
  /** «منطقة الرياض» */
  region: string;
  /** `King Fahd Road` */
  streetEn: string;
  /** `An Narjis District` */
  districtEn: string;
  cityEn: string;
  governorateEn: string;
  regionEn: string;
  /** Within a few kilometres of the city's middle. */
  lat: number;
  lng: number;
}

/** Something sold: `ArabicFaker.product()`, and what a restaurant has, `ArabicFaker.dish()`. */
export interface Product {
  /** «كرسي مكتبي» */
  name: string;
  /** `Office Chair` */
  nameEn: string;
  /** «أثاث مكتبي» */
  category: string;
  /** `Office Furniture` */
  categoryEn: string;
  /** In halalas, what such a thing costs. */
  price: number;
}

/** Something done for a customer: `ArabicFaker.service()`. */
export interface Service extends Product {
  /** How long it takes. */
  minutes: number;
}

/** Something taught: `ArabicFaker.course()`. */
export interface Course extends Product {
  hours: number;
}

/** A place sold or let: `ArabicFaker.property()`. */
export interface Property {
  /** «شقة في حي النرجس» */
  name: string;
  /** `Apartment in An Narjis District` */
  nameEn: string;
  /** «شقة» */
  kind: string;
  /** `Apartment` */
  kindEn: string;
  /** «حي النرجس» */
  district: string;
  /** `An Narjis District` */
  districtEn: string;
  /** In square metres. */
  area: number;
  /** None in a shop or on land. */
  rooms: number;
  bathrooms: number;
  /** In halalas: what it sells for, and what a year in it costs. */
  price: number;
  rent: number;
}

/** A car: `ArabicFaker.vehicle()`. */
export interface Vehicle {
  /** «تويوتا» */
  make: string;
  makeEn: string;
  /** «كامري» */
  model: string;
  modelEn: string;
  /** «سيدان» */
  kind: string;
  /** `Sedan` */
  kindEn: string;
  year: number;
  /** «أبيض» */
  color: string;
  /** `White` */
  colorEn: string;
  /** «ص ق ر 4821»; one of its own. */
  plate: string;
  /** `4821 RGX`: the same plate, in the letters under the Arabic ones. */
  plateEn: string;
}

/** A colour: `ArabicFaker.color()`. */
export interface Color {
  /** «أزرق» */
  name: string;
  /** `Blue` */
  nameEn: string;
  /** `#1e5bb8` */
  hex: string;
}

/** A Saudi bank: `ArabicFaker.bank()`. */
export interface Bank {
  /** «مصرف الراجحي» */
  name: string;
  /** `Al Rajhi Bank` */
  nameEn: string;
  /** `RJHISARI` */
  swift: string;
}

/** A file somebody attached: `ArabicFaker.file()`. */
export interface AttachedFile {
  /** «عقد الإيجار.pdf» */
  name: string;
  /** `application/pdf` */
  type: string;
  /** In bytes. */
  size: number;
}

/** What a customer said of what they got: `ArabicFaker.review()`. */
export interface Review {
  /** Stars, one to five. */
  rating: number;
  /** As happy as the stars are. */
  comment: string;
}

/** What customers ask, and the answer: `ArabicFaker.question()`. */
export interface Question {
  question: string;
  answer: string;
  /** Both in English. */
  questionEn: string;
  answerEn: string;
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

/** No vowel, so none of it reads as a word. */
const LETTERS = [...'BCDFGHJKLMNPQRSTVWXZ'];
/** And no digit that looks like a letter. */
const CODE_LETTERS = [...LETTERS, ...'23456789'];

/** What a company is for, as its name says it: «المقاولات» → «للمقاولات». */
function forActivity(activity: string): string {
  return activity.startsWith('ال') ? `لل${activity.slice(2)}` : `ل${activity}`;
}

/** English words as an address on the internet has them: `Noura Alqahtani` → `noura.alqahtani`. */
function handle(words: string, between: '.' | '-'): string {
  return (words.toLowerCase().match(/[a-z0-9]+/g) ?? []).join(between);
}

const two = (n: number) => String(n).padStart(2, '0');
/** `'08:30'` in minutes from midnight. */
function minutesOf(time: string): number {
  const [, hours, minutes] = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time) ?? [];
  if (!hours) throw new RangeError(`Not a time of the day: ${time}`);
  return Number(hours) * 60 + Number(minutes);
}

/**
 * Made-up data in Arabic, for filling a database while an app is built and for tests: people,
 * companies, addresses, numbers, things and texts that read as real ones do.
 *
 *   const fake = new ArabicFaker('customers');
 *   fake.person().name; // «عبدالمجيد سالم الحربي»
 *
 * The same seed gives the same data every time (with the same version of this package). What must
 * be one of its own in a table (emails, mobiles, IDs, company names…) never repeats in one faker,
 * products, titles and texts repeat only once all have been given, and nothing in it can reach a
 * real person: emails and websites are at `example.com`, mobiles and landlines start with numbers
 * no operator has, and accounts are at a bank that does not exist.
 *
 * A record of your own is made from it by a factory: `defineFactory`. One an app shows in English
 * too has it beside the Arabic (`product.nameEn`), or from `englishOf(faker.department())`.
 */
export class ArabicFaker extends SeededRandom {
  private readonly used = new Set<string>();
  private readonly turns = new Map<readonly unknown[], unknown[]>();

  /**
   * What `make` gives, made again until it is one this faker has not given for `kind`: for a column
   * no two rows share, `fake.unique('sku', () => `SKU-${fake.digits(5)}`)`.
   */
  unique<T extends string | number>(kind: string, make: () => T): T {
    for (let tries = 0; tries < 10_000; tries++) {
      const value = make();
      if (this.used.has(`${kind}:${value}`)) continue;
      this.used.add(`${kind}:${value}`);
      return value;
    }
    throw new RangeError(`No ${kind} is left that this faker has not given already`);
  }

  /** `name`, or `name2`, `name3`… when this faker gave it already for `kind`. */
  private numbered(kind: string, name: string): string {
    let taken = 0;
    return this.unique(kind, () => {
      taken++;
      return taken > 1 ? `${name}${taken}` : name;
    });
  }

  /** One of `list`, none of it twice before all of it was given: a short list repeats itself less. */
  private turn<T>(list: readonly T[]): T {
    let left = this.turns.get(list) as T[] | undefined;
    if (!left?.length) {
      left = this.shuffle(list);
      this.turns.set(list, left);
    }
    return left.pop()!;
  }

  /**
   * `count` of what `make` gives: `fake.times(20, () => fake.person())`, or two of them named,
   * `const [sender, receiver] = fake.times(2, () => fake.person())`.
   */
  times<T, N extends number>(count: N, make: (index: number) => T): Several<T, N> {
    return Array.from({ length: count }, (_, i) => make(i)) as Several<T, N>;
  }

  /** `times`, none of them twice: `fake.distinct(3, () => fake.department())`. */
  distinct<T, N extends number>(count: N, make: () => T): Several<T, N> {
    const made = new Set<T>();
    for (let tries = 0; made.size < count; tries++) {
      if (tries === 10_000) throw new RangeError(`There are not ${count} different ones to give`);
      made.add(make());
    }
    return [...made] as Several<T, N>;
  }

  /** What `make` gives, or null `1 - chance` of the time: for a field that may be empty. */
  maybe<T>(make: () => T, chance = 0.7): T | null {
    return this.boolean(chance) ? make() : null;
  }

  // ── People ──────────────────────────────────────────────────────────────────

  /** A person: their names in Arabic and in English, an email and a mobile of their own. */
  person(gender: Gender = this.boolean() ? 'male' : 'female'): Person {
    const [firstName, firstNameEn] = this.pick(gender === 'male' ? MALE_NAMES : FEMALE_NAMES);
    const men = MALE_NAMES.filter(([name]) => name !== firstName);
    const [father, grandfather] = this.sample(men, 2);
    const [fatherName, fatherNameEn] = father!;
    const [grandfatherName, grandfatherNameEn] = grandfather!;
    const [familyName, familyNameEn] = this.pick(FAMILY_NAMES);
    const nameEn = `${firstNameEn} ${familyNameEn}`;
    const username = this.username(nameEn);
    return {
      gender,
      name: `${firstName} ${fatherName} ${familyName}`,
      fullName: `${firstName} ${fatherName} ${grandfatherName} ${familyName}`,
      firstName,
      fatherName,
      grandfatherName,
      familyName,
      nameEn,
      fullNameEn: `${firstNameEn} ${fatherNameEn} ${grandfatherNameEn} ${familyNameEn}`,
      firstNameEn,
      fatherNameEn,
      grandfatherNameEn,
      familyNameEn,
      username,
      email: `${username}@example.com`,
      mobile: this.mobile(),
    };
  }

  /** A person's name: «نورة عبدالله القحطاني». */
  personName(gender?: Gender): string {
    return this.person(gender).name;
  }

  /** What someone signs in or is known by, of its own, from a name in English when given. */
  username(nameEn = `${this.pick(MALE_NAMES)[1]} ${this.pick(FAMILY_NAMES)[1]}`): string {
    return this.numbered('username', handle(nameEn, '.') || 'user');
  }

  /**
   * An email address of its own, from a name in English letters when given: `noura.alqahtani@…`.
   * At `example.com`, kept for examples (RFC 2606): what is sent there reaches nobody.
   */
  email(nameEn?: string): string {
    return `${this.username(nameEn)}@example.com`;
  }

  /**
   * A Saudi mobile of its own, as it is stored: `+96652…`. 052 is no operator's (in the numbering
   * metadata of libphonenumber, 2026), so a message sent to one by mistake reaches nobody.
   */
  mobile(): string {
    return this.unique('mobile', () => `+96652${this.digits(7)}`);
  }

  /** A birthday (`YYYY-MM-DD`) of someone who is from `from` to `to` years old `today`. */
  birthDate(today: string, from = 18, to = 60): string {
    const first = addCivilDays(addCivilMonths(today, -12 * (to + 1)), 1);
    const last = addCivilMonths(today, -12 * from);
    return addCivilDays(first, this.int(0, civilDaysBetween(first, last)));
  }

  /** A national ID (1…), or a resident's Iqama (2…), of its own, its check digit right. */
  nationalId(kind: 'citizen' | 'resident' = 'citizen'): string {
    return this.unique('id', () => {
      const nine = `${kind === 'citizen' ? 19 : 29}${this.digits(7)}`;
      return `${nine}${luhnDigit(nine)}`;
    });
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
    return gender === 'male' ? nationality : womansNationality(nationality);
  }

  /**
   * What someone is to another, an emergency contact: «أخ», or «أخت» for a woman. To a child, what
   * a guardian is: a parent seven times in ten, `relation(guardian.gender, 'child')`.
   */
  relation(gender: Gender = 'male', to: 'adult' | 'child' = 'adult'): string {
    const parent = to === 'child' && this.boolean(0.7);
    const [male, female] = parent
      ? RELATIONS[0]!
      : this.pick(to === 'child' ? GUARDIANS : RELATIONS);
    return gender === 'male' ? male : female;
  }

  // ── Work and study ──────────────────────────────────────────────────────────

  /** What someone does, and the department it is in: «محاسبة» in «المالية». */
  job(gender: Gender = 'male'): Job {
    const [male, female, titleEn, department] = this.pick(JOBS);
    const title = gender === 'male' ? male : female;
    return { title, titleEn, department, departmentEn: englishOf(department) };
  }

  /** What someone does: «محاسب», or «محاسبة» for a woman. */
  jobTitle(gender: Gender = 'male'): string {
    return this.job(gender).title;
  }

  /** «الموارد البشرية» */
  department(): string {
    return this.turn(DEPARTMENTS)[0];
  }

  /** «بكالوريوس» */
  qualification(): string {
    return this.pick(QUALIFICATIONS)[0];
  }

  /** What someone studied: «نظم المعلومات». */
  major(): string {
    return this.turn(MAJORS)[0];
  }

  /** What a doctor or a clinic is for: «طب الأطفال». */
  specialty(): string {
    return this.turn(SPECIALTIES)[0];
  }

  // ── Companies and money ─────────────────────────────────────────────────────

  /** What a brand, a project or a building is called: «واحة الندى». */
  brand(): string {
    return this.turn(BRANDS)[0];
  }

  /** A company: its name in Arabic and in English, what it does, its numbers and its contacts. */
  company(): Company {
    let [brand, brandEn] = BRANDS[0]!;
    let [activity, activityEn] = ACTIVITIES[0]!;
    let nameEn = '';
    const name = this.unique('company', () => {
      [brand, brandEn] = this.turn(BRANDS);
      const [kind, kindEn] = this.pick(COMPANY_KINDS);
      [activity, activityEn] = this.pick(ACTIVITIES);
      nameEn = `${brandEn} ${activityEn} ${kindEn}`;
      return `${kind} ${brand} ${forActivity(activity)}`;
    });
    const website = this.website(brandEn);
    return {
      name,
      nameEn,
      brand,
      brandEn,
      activity,
      activityEn,
      crNumber: this.crNumber(),
      vatNumber: this.vatNumber(),
      email: `info@${website.slice('https://'.length)}`,
      phone: this.landline(),
      website,
    };
  }

  /** A commercial registration number (السجل التجاري) of its own: ten digits. */
  crNumber(): string {
    return this.unique('cr', () => `9${this.digits(9)}`);
  }

  /** A VAT registration number (الرقم الضريبي) of its own: fifteen digits, the first and last 3. */
  vatNumber(): string {
    return this.unique('vat', () => `39${this.digits(8)}00003`);
  }

  /**
   * A Saudi landline of its own, as it is stored: `+96610…`. 010 is no region's (in the numbering
   * metadata of libphonenumber, 2026), so a call to one reaches nobody.
   */
  landline(): string {
    return this.unique('landline', () => `+96610${this.digits(7)}`);
  }

  /** A website of its own, from a name in English when given: `https://wahat-alnada.example.com`. */
  website(nameEn = this.turn(BRANDS)[1]): string {
    return `https://${this.numbered('website', handle(nameEn, '-') || 'www')}.example.com`;
  }

  /** «مصرف الراجحي», its name in English and its SWIFT code. */
  bank(): Bank {
    const [name, nameEn, swift] = this.pick(BANKS);
    return { name, nameEn, swift };
  }

  /** A Saudi IBAN of its own, its check digits right, at bank 00, which is no bank's. */
  iban(): string {
    return this.unique('iban', () => {
      const account = `00${this.digits(18)}`;
      return `SA${ibanDigits(account)}${account}`;
    });
  }

  /** An amount in halalas, from `from` riyals to `to`, without a fraction of a riyal. */
  money(from: number, to: number): number {
    return this.int(from, to) * HALALAS;
  }

  // ── Places ──────────────────────────────────────────────────────────────────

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

  /**
   * A national address (العنوان الوطني), in `city` when given. Its short address starts with X: a
   * real one starts with its region's letter, and no region is called by one that does.
   */
  address(city: City = this.city()): Address {
    /** About three kilometres either way. */
    const near = (degrees: number) =>
      Math.round((degrees + this.int(-300, 300) / 10_000) * 10_000) / 10_000;
    const buildingNumber = String(this.int(2000, 8999));
    const [street, streetEn] = this.pick(STREETS);
    const [district, districtEn] = this.pick(DISTRICTS);
    const governorate = SAUDI_GOVERNORATES.find((g) => g.code === city.governorate)!;
    const region = SAUDI_REGIONS.find((r) => r.code === city.region)!;
    return {
      buildingNumber,
      street,
      district,
      city: city.name,
      postalCode: `${POSTAL_ZONES[city.region]}${this.digits(4)}`,
      additionalNumber: String(this.int(2000, 8999)),
      shortAddress: `X${this.letters(3)}${buildingNumber}`,
      governorate: governorate.name,
      region: region.name,
      streetEn,
      districtEn,
      cityEn: city.nameEn,
      governorateEn: governorate.nameEn,
      regionEn: region.nameEn,
      lat: near(city.lat),
      lng: near(city.lng),
    };
  }

  // ── Things ──────────────────────────────────────────────────────────────────

  /** Something sold: its name, its kind and what it costs. */
  product(): Product {
    const [name, nameEn, category, from, to] = this.turn(PRODUCTS);
    const categoryEn = PRODUCT_KINDS[category];
    return { name, nameEn, category, categoryEn, price: this.money(from, to) };
  }

  /** Something done for a customer: «صيانة مكيف», its kind, its price and how long it takes. */
  service(): Service {
    const [name, nameEn, category, from, to, minutes] = this.turn(SERVICES);
    const categoryEn = SERVICE_KINDS[category];
    return { name, nameEn, category, categoryEn, price: this.money(from, to), minutes };
  }

  /** What a menu has: «كبسة دجاج», its section and its price. */
  dish(): Product {
    const [name, nameEn, category, from, to] = this.turn(DISHES);
    const categoryEn = DISH_KINDS[category];
    return { name, nameEn, category, categoryEn, price: this.money(from, to) };
  }

  /** Something taught: «أساسيات المحاسبة», its kind, its hours and its price. */
  course(): Course {
    const [name, nameEn, category, hours, [from, to]] = this.turn(COURSES);
    const categoryEn = COURSE_KINDS[category];
    const price = this.money(from, to);
    return { name, nameEn, category, categoryEn, price, hours: this.int(...hours) };
  }

  /**
   * A place sold or let: its kind, its space and rooms, its price. In the district of an address
   * when given: `fake.property(fake.address(city))`.
   */
  property(at?: Pick<Address, 'district' | 'districtEn'>): Property {
    const [picked, pickedEn] = at ? [at.district, at.districtEn] : this.pick(DISTRICTS);
    const [kind, kindEn, area, rooms, metre] = this.turn(PROPERTIES);
    const space = this.int(...area);
    const count = this.int(...rooms);
    const thousands = Math.round((space * this.int(...metre)) / 1000);
    const price = thousands * 1000 * HALALAS;
    return {
      name: `${kind} في ${picked}`,
      nameEn: `${kindEn} in ${pickedEn}`,
      kind,
      kindEn,
      district: picked,
      districtEn: pickedEn,
      area: space,
      rooms: count,
      bathrooms: Math.ceil(count / 2),
      price,
      // From five to eight in a hundred of its price a year, in hundreds of riyals.
      rent: Math.round((thousands * this.int(50, 80)) / 100) * 100 * HALALAS,
    };
  }

  /** A car, its plate one of its own, no more than ten years old `today` (`YYYY-MM-DD`). */
  vehicle(today: string): Vehicle {
    const [make, makeEn, model, modelEn, kind] = this.pick(VEHICLES);
    const plate = this.plate();
    const [letters, number] = [plate.slice(0, 5).split(' '), plate.slice(6)];
    const [color, colorEn] = this.pick(CAR_COLORS);
    return {
      make,
      makeEn,
      model,
      modelEn,
      kind,
      kindEn: VEHICLE_KINDS[kind],
      year: Number(today.slice(0, 4)) - this.int(0, 10),
      color,
      colorEn,
      plate,
      // Under the first Arabic letter, which is on the right, is the last Latin one.
      plateEn: `${number} ${letters
        .map((letter) => PLATE_LETTERS[letter])
        .reverse()
        .join('')}`,
    };
  }

  /** A Saudi plate of its own: «ص ق ر 4821». */
  plate(): string {
    return this.unique(
      'plate',
      () => `${[...this.pick(PLATE_WORDS)].join(' ')} ${this.int(1000, 9999)}`,
    );
  }

  /** «أزرق», its name in English and on a screen (`#1e5bb8`). */
  color(): Color {
    const [name, nameEn, hex] = this.pick(COLORS);
    return { name, nameEn, hex };
  }

  /** What a thing is counted or measured in: «كرتون». */
  unit(): string {
    return this.pick(UNITS)[0];
  }

  /** A file somebody attached: «عقد الإيجار.pdf», its type and its size. */
  file(): AttachedFile {
    const [name, extension] = this.turn(FILES);
    return {
      name: `${name}.${extension}`,
      type: MIME_TYPES[extension]!,
      size: this.int(40_000, 4_000_000),
    };
  }

  /**
   * A picture for an `<img>`, of nobody and from nowhere: the first letter of `name` on a colour,
   * written in the address itself (`data:image/svg+xml,…`), about 400 letters long.
   */
  image(name = this.pick(BRANDS)[0]): string {
    const letter = [...name.trim()][0] ?? '';
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">' +
      `<path fill="#${this.pick(TILES)}" d="M0 0h80v80H0z"/>` +
      '<text x="40" y="54" font-family="sans-serif" font-size="40" fill="#fff" text-anchor="middle">' +
      `${letter.replace(/[<&]/, '')}</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  // ── Texts ───────────────────────────────────────────────────────────────────

  /** What a task, a request or a ticket is called: «متابعة عرض السعر». */
  title(): string {
    return this.turn(TITLES)[0];
  }

  /** What people go to: «ملتقى رواد الأعمال». */
  event(): string {
    return this.turn(EVENTS)[0];
  }

  /** What a post, a piece of news or an announcement is called: «افتتاح فرعنا الجديد». */
  headline(): string {
    return this.turn(HEADLINES)[0];
  }

  /** A line about a customer, an order or a task: «يفضّل التواصل مساءً». */
  note(): string {
    return this.turn(NOTES);
  }

  /** A sentence that stands on its own. */
  sentence(): string {
    return this.turn(SENTENCES)[0];
  }

  /** A few sentences (three unless told), none of them twice. */
  paragraph(sentences = 3): string {
    return this.sample(SENTENCES, sentences)
      .map(([sentence]) => sentence)
      .join(' ');
  }

  /** What a product, a service or anything sold says of itself, in two sentences unless told. */
  description(sentences = 2): string {
    return this.sample(DESCRIPTIONS, sentences)
      .map(([sentence]) => sentence)
      .join(' ');
  }

  /** What a customer writes: «متى يصل طلبي؟». */
  message(): string {
    return this.turn(MESSAGES);
  }

  /** What customers ask, and the answer. */
  question(): Question {
    const [question, answer, questionEn, answerEn] = this.turn(QUESTIONS);
    return { question, answer, questionEn, answerEn };
  }

  /** What a customer said of what they got: most are happy, and the words go with the stars. */
  review(): Review {
    const rating = this.weighted([
      [5, 9],
      [4, 6],
      [3, 2],
      [2, 1],
      [1, 1],
    ]);
    return { rating, comment: this.turn(REVIEWS[rating - 1]!) };
  }

  /** A word or two that tells a record from the rest: «عاجل», «الأكثر طلبًا». */
  tag(): string {
    return this.turn(TAGS)[0];
  }

  // ── Codes, and where a visitor came from ────────────────────────────────────

  /** `count` capital letters that read as no word: `letters(3)` → `KRD`. */
  letters(count: number): string {
    return this.times(count, () => this.pick(LETTERS)).join('');
  }

  /** A code of its own, a coupon's or a booking's: `K7M2QX`. For made-up data: never a secret. */
  code(length = 6): string {
    return this.unique('code', () => this.times(length, () => this.pick(CODE_LETTERS)).join(''));
  }

  /** A UUID (version 4), the same for the same seed: for an id a row must have. */
  uuid(): string {
    const hex = this.times(32, () => this.int(0, 15).toString(16));
    hex[12] = '4';
    hex[16] = this.pick(['8', '9', 'a', 'b']);
    const part = (from: number, to: number) => hex.slice(from, to).join('');
    return [part(0, 8), part(8, 12), part(12, 16), part(16, 20), part(20, 32)].join('-');
  }

  /**
   * A barcode (EAN-13) of its own, its check digit right. It starts with 2, which GS1 keeps for
   * codes a shop makes for itself, so it is no product's.
   */
  barcode(): string {
    return this.unique('barcode', () => {
      const twelve = `2${this.digits(11)}`;
      return `${twelve}${barcodeDigit(twelve)}`;
    });
  }

  /** An IP address kept for examples (RFC 5737): nobody's. */
  ip(): string {
    return `${this.pick(['192.0.2', '198.51.100', '203.0.113'])}.${this.int(1, 254)}`;
  }

  /** A device's MAC address, of those kept for documents (RFC 7042). */
  mac(): string {
    return `00:00:5e:00:53:${this.int(0, 255).toString(16).padStart(2, '0')}`;
  }

  /** What a browser says it is, on a phone or a computer. */
  userAgent(): string {
    return this.pick(USER_AGENTS);
  }

  // ── Dates and times ─────────────────────────────────────────────────────────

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
   * `count` instants between `from` and `to` days after `now`, the earliest first: when an order
   * was placed and when it was paid, `const [placedAt, paidAt] = fake.timeline(now, 2, -30, 0)`, or
   * when each row of a list was added.
   */
  timeline<N extends number>(now: Date, count: N, from: number, to: number): Several<Date, N> {
    const instants: Date[] = this.times(count, () => this.instant(now, from, to));
    return instants.sort((a, b) => a.getTime() - b.getTime()) as Several<Date, N>;
  }

  /** A time of the day (`HH:MM`) on a quarter of an hour, from `from` to `to`, either included. */
  time(from = '08:00', to = '21:00'): string {
    const at = this.int(Math.ceil(minutesOf(from) / 15), Math.floor(minutesOf(to) / 15)) * 15;
    return `${two(Math.floor(at / 60))}:${two(at % 60)}`;
  }

  /**
   * When people meet, from `from` days after `now` to `to` days after it, either included: at an
   * hour of the day in Riyadh they would.
   */
  appointment(now: Date, from: number, to: number): Appointment {
    const day = this.date(businessToday(now), from, to);
    const startsAt = new Date(businessInstant(day, this.time()));
    const minutes = this.int(2, 12) * 15;
    return { startsAt, endsAt: new Date(startsAt.getTime() + minutes * MINUTE), minutes };
  }
}
