import {
  isSaudiIban,
  isSaudiId,
  normalizeSaudiMobile,
  toBusinessParts,
  validateNationalAddress,
} from '@rawasi/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { englishOf } from '../english';
import { ArabicFaker, type Person } from '../faker';
import { COUNTRIES, SAUDI_CITIES, SAUDI_GOVERNORATES, SAUDI_REGIONS } from '../places';
import { BANKS } from '../words/banks';
import { COMPANY_FIRST, COMPANY_SECOND } from '../words/companies';
import { COURSES } from '../words/courses';
import { DISHES } from '../words/dishes';
import { FEMALE_NAMES, MALE_NAMES } from '../words/names';
import { MAJORS, QUALIFICATIONS, RELATIONS, SPECIALTIES } from '../words/people';
import { PRODUCTS } from '../words/products';
import { PROPERTIES } from '../words/properties';
import { SERVICES } from '../words/services';
import {
  DESCRIPTIONS,
  EVENTS,
  HEADLINES,
  MESSAGES,
  NOTES,
  REVIEWS,
  SENTENCES,
  TITLES,
} from '../words/texts';
import { COLORS, TAGS, UNITS } from '../words/things';
import { PLATE_LETTERS, VEHICLES } from '../words/vehicles';
import { DEPARTMENTS, JOBS } from '../words/work';

const TODAY = '2027-03-10';
const NOW = new Date('2027-03-10T09:00:00.000Z');

const first = (list: readonly (readonly [string, ...unknown[]])[]) => list.map(([ar]) => ar);

describe('ArabicFaker', () => {
  it('makes the same data for the same seed', () => {
    const make = (seed: number) => {
      const fake = new ArabicFaker(seed);
      return [
        fake.times(3, () => fake.person()),
        fake.company(),
        fake.address(),
        fake.product(),
        fake.vehicle(TODAY),
        fake.property(),
        fake.uuid(),
        fake.paragraph(),
        fake.date(TODAY, -30, 30),
        fake.instant(NOW, -30, 30),
        fake.appointment(NOW, -30, 30),
      ];
    };
    expect(make(1)).toEqual(make(1));
    expect(make(1)).not.toEqual(make(2));
  });

  it('makes people: three names, the father’s a man’s, the first by gender', () => {
    const fake = new ArabicFaker(4);
    const men = MALE_NAMES.map(([ar]) => ar);
    const women = FEMALE_NAMES.map(([ar]) => ar);
    for (const person of fake.times(200, () => fake.person())) {
      const [first, father, ...family] = person.name.split(' ');
      expect(person.gender === 'male' ? men : women).toContain(first);
      expect(men).toContain(father);
      expect(father).not.toBe(first);
      expect(family.join(' ')).toBe(person.familyName);
      expect(person.firstName).toBe(first);
      expect(person.fatherName).toBe(father);
      expect(men).toContain(person.grandfatherName);
      expect([first, father]).not.toContain(person.grandfatherName);
      expect(person.fullName.split(' ')).toEqual([
        first,
        father,
        person.grandfatherName,
        person.familyName,
      ]);
      expect(person.nameEn).toMatch(/^[A-Z][a-z]+ Al[a-z]+$/);
      expect(person.nameEn).toBe(`${person.firstNameEn} ${person.familyNameEn}`);
      // As the Arabic is, each of the four the English of its own.
      const inEnglish = (name: string) => MALE_NAMES.find(([ar]) => ar === name)?.[1];
      expect(person.fatherNameEn).toBe(inEnglish(person.fatherName));
      expect(person.grandfatherNameEn).toBe(inEnglish(person.grandfatherName));
      expect(person.fullNameEn.split(' ')).toEqual([
        person.firstNameEn,
        person.fatherNameEn,
        person.grandfatherNameEn,
        person.familyNameEn,
      ]);
      expect(person.email).toBe(`${person.username}@example.com`);
      expect(person.username.startsWith(person.firstNameEn.toLowerCase())).toBe(true);
    }
    expect(fake.person('female').gender).toBe('female');
    expect(women).toContain(fake.personName('female').split(' ')[0]);
    expect(men).toContain(fake.personName('male').split(' ')[0]);
  });

  it('gives each their own email, mobile and numbers, valid and reaching nobody', () => {
    const fake = new ArabicFaker(2);
    const people = fake.times(3000, () => fake.person());
    const emails = people.map((p) => p.email);
    const mobiles = people.map((p) => p.mobile);
    expect(new Set(emails).size).toBe(3000);
    expect(new Set(mobiles).size).toBe(3000);
    for (const email of emails) expect(email).toMatch(/^[a-z]+\.[a-z]+\d*@example\.com$/);
    for (const mobile of mobiles) {
      expect(mobile).toMatch(/^\+96652\d{7}$/);
      expect(normalizeSaudiMobile(mobile)).toBe(mobile);
    }

    const ids = fake.times(500, () => fake.nationalId());
    const iqamas = fake.times(500, () => fake.nationalId('resident'));
    expect(new Set([...ids, ...iqamas]).size).toBe(1000);
    for (const id of ids) expect([id[0], isSaudiId(id)]).toEqual(['1', true]);
    for (const id of iqamas) expect([id[0], isSaudiId(id)]).toEqual(['2', true]);

    const ibans = fake.times(500, () => fake.iban());
    expect(new Set(ibans).size).toBe(500);
    for (const iban of ibans) {
      expect(iban).toMatch(/^SA\d{2}00\d{18}$/);
      expect(isSaudiIban(iban)).toBe(true);
    }
  });

  it('numbers an email when its name is taken, and makes one of any name', () => {
    const fake = new ArabicFaker();
    expect(fake.email('Noura Alqahtani')).toBe('noura.alqahtani@example.com');
    expect(fake.email('Noura Alqahtani')).toBe('noura.alqahtani2@example.com');
    expect(fake.username('Noura Alqahtani')).toBe('noura.alqahtani3');
    expect(fake.email('نورة')).toBe('user@example.com');
    expect(fake.email()).toMatch(/^[a-z]+\.[a-z]+@example\.com$/);
    expect(fake.username()).toMatch(/^[a-z]+\.[a-z]+$/);
    expect(fake.website('Wahat Alnada')).toBe('https://wahat-alnada.example.com');
    expect(fake.website('Wahat Alnada')).toBe('https://wahat-alnada2.example.com');
    expect(fake.website('واحة الندى')).toBe('https://www.example.com');
    expect(fake.website()).toMatch(/^https:\/\/[a-z]+-al[a-z]+\.example\.com$/);
  });

  it('gives a column no two rows share what no other row has', () => {
    const fake = new ArabicFaker('أكواد');
    const make = () => `SKU-${fake.digits(2)}`;
    expect(new Set(fake.times(100, () => fake.unique('sku', make))).size).toBe(100);
    expect(() => fake.unique('sku', make)).toThrow('No sku is left');
    // Another column starts over.
    expect(fake.unique('code', make)).toMatch(/^SKU-\d\d$/);
    expect(fake.unique('table', () => fake.int(1, 1))).toBe(1);
  });

  it('is as old as it is asked, on the day it is asked', () => {
    const fake = new ArabicFaker('أعمار');
    /** How old someone born on `date` is on `today`. */
    const age = (date: string, today: string) =>
      Number(today.slice(0, 4)) -
      Number(date.slice(0, 4)) -
      (date.slice(5) > today.slice(5) ? 1 : 0);
    for (const today of [TODAY, '2028-02-29', '2027-12-31', '2027-01-01']) {
      const ages = fake.times(800, () => age(fake.birthDate(today, 6, 9), today));
      expect([...new Set(ages)].sort()).toEqual([6, 7, 8, 9]);
      for (const date of fake.times(200, () => fake.birthDate(today))) {
        expect(age(date, today)).toBeGreaterThanOrEqual(18);
        expect(age(date, today)).toBeLessThanOrEqual(60);
      }
    }
  });

  it('makes companies, none twice, with numbers written as theirs are', () => {
    const fake = new ArabicFaker(6);
    const companies = fake.times(900, () => fake.company());
    expect(new Set(companies.map((c) => c.name)).size).toBe(900);
    expect(new Set(companies.map((c) => c.crNumber)).size).toBe(900);
    expect(new Set(companies.map((c) => c.vatNumber)).size).toBe(900);
    // «واحة الندى» is not there twice, as a contractor and as a printer, while others are left.
    const words = companies.slice(0, 400).map((c) => c.name.split(' ').slice(1, 3).join(' '));
    expect(new Set(words).size).toBe(400);
    for (const c of companies) {
      expect(c.name).toMatch(/^(شركة|مؤسسة) \S+ \S+ ل/);
      expect(c.nameEn).toMatch(/ (Company|Establishment)$/);
      const does = c.activity.startsWith('ال') ? `لل${c.activity.slice(2)}` : `ل${c.activity}`;
      expect(c.name.endsWith(` ${does}`)).toBe(true);
      expect(c.crNumber).toMatch(/^\d{10}$/);
      expect(c.vatNumber).toMatch(/^3\d{13}3$/);
      expect(c.name).toContain(` ${c.brand} `);
      expect(c.nameEn.startsWith(`${c.brandEn} `)).toBe(true);
      expect(c.website).toMatch(/^https:\/\/[a-z]+-al[a-z]+\d*\.example\.com$/);
      expect(c.email).toBe(`info@${c.website.slice(8)}`);
      expect(c.phone).toMatch(/^\+96610\d{7}$/);
    }
    for (const field of ['email', 'website', 'phone'] as const)
      expect(new Set(companies.map((c) => c[field])).size).toBe(900);
    expect(fake.landline()).toMatch(/^\+96610\d{7}$/);
  });

  it('knows the banks, and gives none of them an account', () => {
    const fake = new ArabicFaker('بنوك');
    const banks = fake.times(300, () => fake.bank());
    expect(new Set(banks.map((b) => b.name)).size).toBe(BANKS.length);
    expect(banks).toContainEqual({
      name: 'مصرف الراجحي',
      nameEn: 'Al Rajhi Bank',
      swift: 'RJHISARI',
    });
  });

  it('makes national addresses in real cities, the postal code of their zone', () => {
    const fake = new ArabicFaker(8);
    for (const address of fake.times(300, () => fake.address())) {
      expect(validateNationalAddress(address)).toEqual({});
      const region = SAUDI_REGIONS.find((r) => r.name === address.region)!;
      const city = SAUDI_CITIES.find((c) => c.name === address.city && c.region === region.code)!;
      const governorate = SAUDI_GOVERNORATES.find((g) => g.code === city.governorate)!;
      expect(address.governorate).toBe(governorate.name);
      expect(address).toMatchObject({
        streetEn: englishOf(address.street),
        districtEn: englishOf(address.district),
        cityEn: city.nameEn,
        governorateEn: governorate.nameEn,
        regionEn: region.nameEn,
      });
      expect(Math.abs(address.lat - city.lat)).toBeLessThanOrEqual(0.031);
      expect(Math.abs(address.lng - city.lng)).toBeLessThanOrEqual(0.031);
      // The short address ends with the building's number, and is in no region.
      expect(address.shortAddress).toMatch(/^X[A-Z]{3}\d{4}$/);
      expect(address.shortAddress.slice(4)).toBe(address.buildingNumber);
    }
    expect(SAUDI_REGIONS.filter((r) => r.nameEn.startsWith('X'))).toEqual([]);
    const city = (code: string) => SAUDI_CITIES.find((c) => c.code === code)!;
    expect(fake.address(city('riyadh'))).toMatchObject({ city: 'الرياض', region: 'منطقة الرياض' });
    expect(fake.address(city('riyadh')).postalCode[0]).toBe('1');
    expect(fake.address(city('jeddah')).postalCode[0]).toBe('2');
    expect(fake.address(city('dammam')).postalCode[0]).toBe('3');
    expect(fake.address(city('abha')).postalCode[0]).toBe('6');
  });

  it('picks from every city, the large ones more', () => {
    const fake = new ArabicFaker(10);
    const cities = fake.times(400, () => fake.city());
    for (const c of cities) expect(SAUDI_CITIES).toContain(c);
    const riyadh = cities.filter((c) => c.code === 'riyadh').length;
    expect(riyadh).toBeGreaterThan(5);
    expect(new Set(cities).size).toBeGreaterThan(60);
  });

  it('picks from the cities and countries it is given, with what else each has', () => {
    const fake = new ArabicFaker(12);
    const eastern = SAUDI_CITIES.filter((c) => c.region === 'SA-04');
    const cities = fake.times(200, () => fake.city(eastern));
    for (const c of cities) expect(eastern).toContain(c);
    // The large ones more here too.
    expect(cities.filter((c) => c.code === 'dammam').length).toBeGreaterThan(20);
    // None of the large ones is there: any of them.
    const small = eastern.filter((c) => c.code === 'ras-tanura' || c.code === 'an-nuayriyah');
    expect(small).toHaveLength(2);
    expect(new Set(fake.times(50, () => fake.city(small)))).toEqual(new Set(small));

    // A table's rows: the city and its row's id together.
    const rows = SAUDI_CITIES.map((c, i) => ({ ...c, id: i }));
    const { id, code } = fake.city(rows);
    expect(SAUDI_CITIES[id]!.code).toBe(code);

    const gulf = COUNTRIES.filter((c) => ['SA', 'AE', 'KW'].includes(c.code));
    expect(new Set(fake.times(50, () => fake.country(gulf)))).toEqual(new Set(gulf));
    const abroad = gulf.filter((c) => c.code !== 'SA');
    expect(new Set(fake.times(50, () => fake.country(abroad)))).toEqual(new Set(abroad));
    expect(() => fake.city([])).toThrow(RangeError);
  });

  it('gives several with none twice, and says when there are not enough', () => {
    const fake = new ArabicFaker('الفرق');
    const departments = fake.distinct(10, () => fake.department());
    expect(new Set(departments).size).toBe(10);
    expect(() => fake.distinct(3, () => fake.boolean())).toThrow(RangeError);
  });

  it('gives work, nationalities, products and texts', () => {
    const fake = new ArabicFaker(11);
    for (const country of fake.times(100, () => fake.country())) {
      expect(COUNTRIES).toContain(country);
      expect(country.nationality).not.toBeNull();
    }
    const men = new Set(fake.times(200, () => fake.nationality()));
    expect(men).toContain('سعودي');
    expect(men).toContain('مصري');
    expect(new Set(fake.times(200, () => fake.nationality('female')))).toContain('سعودية');
    const said = COUNTRIES.map((c) => c.nationalityEn);
    for (const gender of ['male', 'female'] as const)
      for (const nationality of fake.times(100, () => fake.nationality(gender)))
        expect(said).toContain(englishOf(nationality));
    expect(fake.jobTitle()).not.toBe('');
    expect(new Set(fake.times(300, () => fake.jobTitle('female')))).toContain('محاسبة');
    expect(new Set(fake.times(300, () => fake.jobTitle('male')))).toContain('محاسب');
    for (const job of fake.times(100, () => fake.job('female'))) {
      const [, , titleEn, department] = JOBS.find(([, female]) => female === job.title)!;
      expect(job).toMatchObject({ titleEn, department, departmentEn: englishOf(department) });
    }
    expect(fake.department()).not.toBe('');
    expect(fake.brand()).toMatch(/^[ء-ي]+ ال[ء-ي]+$/);
    expect(fake.title()).not.toBe('');
    expect(fake.note()).not.toBe('');
    expect(fake.sentence()).toMatch(/\.$/);
    expect(fake.paragraph().match(/\./g)).toHaveLength(3);
    expect(fake.paragraph(5).match(/\./g)).toHaveLength(5);
    for (const product of fake.times(100, () => fake.product())) {
      expect(Number.isSafeInteger(product.price)).toBe(true);
      expect(product.price % 100).toBe(0);
      expect(product.price).toBeGreaterThan(0);
    }
  });

  it('gives what a school, a clinic and a personnel file ask for', () => {
    const fake = new ArabicFaker('ملفات');
    const men = RELATIONS.map(([male]) => male);
    const women = RELATIONS.map(([, female]) => female);
    expect(new Set(fake.times(200, () => fake.relation()))).toEqual(new Set(men));
    expect(new Set(fake.times(200, () => fake.relation('female')))).toEqual(new Set(women));
    // A child's guardian: a parent mostly, never a wife, a son or a friend.
    const guardians = fake.times(400, () => fake.relation('female', 'child'));
    expect(new Set(guardians)).toEqual(new Set(['أم', 'أخت', 'عمة', 'خالة', 'جدة']));
    expect(guardians.filter((relation) => relation === 'أم').length).toBeGreaterThan(240);
    expect(fake.times(50, () => fake.relation('male', 'child'))).toContain('أب');
    expect(first(QUALIFICATIONS)).toContain(fake.qualification());
    expect(first(MAJORS)).toContain(fake.major());
    expect(first(SPECIALTIES)).toContain(fake.specialty());
  });

  it('gives things sold, served, taught and let, at what each costs', () => {
    const fake = new ArabicFaker('أسعار');
    const between = (price: number, from: number, to: number) => {
      expect(price % 100).toBe(0);
      expect(price).toBeGreaterThanOrEqual(from * 100);
      expect(price).toBeLessThanOrEqual(to * 100);
    };
    for (const service of fake.times(100, () => fake.service())) {
      const [, nameEn, category, from, to, minutes] = SERVICES.find(
        ([name]) => name === service.name,
      )!;
      const categoryEn = englishOf(category);
      expect(service).toMatchObject({ nameEn, category, categoryEn, minutes });
      between(service.price, from, to);
    }
    for (const dish of fake.times(100, () => fake.dish())) {
      const [, nameEn, category, from, to] = DISHES.find(([name]) => name === dish.name)!;
      expect(dish).toMatchObject({ nameEn, category, categoryEn: englishOf(category) });
      between(dish.price, from, to);
    }
    for (const course of fake.times(100, () => fake.course())) {
      const [, nameEn, category, hours, price] = COURSES.find(([name]) => name === course.name)!;
      expect(course).toMatchObject({ nameEn, category, categoryEn: englishOf(category) });
      between(course.price, ...price);
      expect(course.hours).toBeGreaterThanOrEqual(hours[0]);
      expect(course.hours).toBeLessThanOrEqual(hours[1]);
    }
    for (const property of fake.times(300, () => fake.property())) {
      const [, kindEn, area, rooms, metre] = PROPERTIES.find(([kind]) => kind === property.kind)!;
      expect(property.name).toBe(`${property.kind} في ${property.district}`);
      expect(property).toMatchObject({ kindEn, districtEn: englishOf(property.district) });
      expect(property.nameEn).toBe(`${kindEn} in ${property.districtEn}`);
      expect(property.area).toBeGreaterThanOrEqual(area[0]);
      expect(property.area).toBeLessThanOrEqual(area[1]);
      expect(property.rooms).toBeGreaterThanOrEqual(rooms[0]);
      expect(property.rooms).toBeLessThanOrEqual(rooms[1]);
      expect(property.bathrooms > 0).toBe(property.rooms > 0);
      // Whole thousands of riyals, so a little to either side of the metres' price.
      between(property.price, property.area * metre[0] - 1000, property.area * metre[1] + 1000);
      expect(property.rent % 10_000).toBe(0);
      expect(property.rent / property.price).toBeGreaterThan(0.04);
      expect(property.rent / property.price).toBeLessThan(0.09);
    }
    // Where an address is, in both languages.
    const address = fake.address();
    expect(fake.property(address).name.endsWith(` في ${address.district}`)).toBe(true);
    expect(fake.property(address).nameEn.endsWith(` in ${address.districtEn}`)).toBe(true);
  });

  it('gives cars that are there, each with a plate of its own', () => {
    const fake = new ArabicFaker('سيارات');
    const cars = fake.times(500, () => fake.vehicle(TODAY));
    expect(new Set(cars.map((c) => c.plate)).size).toBe(500);
    for (const car of cars) {
      const [, , , , kind] = VEHICLES.find(
        ([make, makeEn, model, modelEn]) =>
          [make, makeEn, model, modelEn].join() ===
          [car.make, car.makeEn, car.model, car.modelEn].join(),
      )!;
      expect(car.kind).toBe(kind);
      expect(car).toMatchObject({ kindEn: englishOf(kind), colorEn: englishOf(car.color) });
      expect(car.year).toBeGreaterThanOrEqual(2017);
      expect(car.year).toBeLessThanOrEqual(2027);
      expect(car.plate).toMatch(/^\S \S \S [1-9]\d{3}$/);
      const [first, second, third, number] = car.plate.split(' ') as [
        string,
        string,
        string,
        string,
      ];
      // The first letter, read from the right, stands over the last Latin one.
      const latin = [third, second, first].map((letter) => PLATE_LETTERS[letter]).join('');
      expect(car.plateEn).toBe(`${number} ${latin}`);
    }
    expect(fake.plate()).toMatch(/^\S \S \S \d{4}$/);
  });

  it('gives colours, units, tags and files a program can read', () => {
    const fake = new ArabicFaker('أشياء');
    const color = fake.color();
    expect(COLORS).toContainEqual([color.name, color.nameEn, color.hex]);
    expect(first(UNITS)).toContain(fake.unit());
    expect(first(TAGS)).toContain(fake.tag());
    for (const file of fake.times(60, () => fake.file())) {
      expect(file.name).toMatch(/^[ء-ي ]+\.(pdf|xlsx|docx|jpg|png)$/);
      if (file.name.endsWith('.pdf')) expect(file.type).toBe('application/pdf');
      if (file.name.endsWith('.jpg')) expect(file.type).toBe('image/jpeg');
      expect(Number.isSafeInteger(file.size)).toBe(true);
    }
  });

  it('draws a picture of a name’s first letter, in an address that asks nobody for it', () => {
    const fake = new ArabicFaker('صور');
    const drawn = (address: string) => {
      expect(address.startsWith('data:image/svg+xml,')).toBe(true);
      return decodeURIComponent(address.slice('data:image/svg+xml,'.length));
    };
    expect(drawn(fake.image('نورة القحطاني'))).toMatch(
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" .* fill="#[0-9a-f]{6}" .*>ن<\/text><\/svg>$/,
    );
    // Nothing of the name is read as markup.
    expect(drawn(fake.image('<b>'))).toMatch(/><\/text><\/svg>$/);
    expect(drawn(fake.image(' '))).toMatch(/><\/text><\/svg>$/);
    expect(drawn(fake.image())).toMatch(/>[ء-ي]<\/text><\/svg>$/);
  });

  it('writes what customers do, the words of a review as happy as its stars', () => {
    const fake = new ArabicFaker('آراء');
    const reviews = fake.times(600, () => fake.review());
    for (const { rating, comment } of reviews) expect(REVIEWS[rating - 1]).toContain(comment);
    const stars = (n: number) => reviews.filter((r) => r.rating === n).length;
    expect(stars(5)).toBeGreaterThan(stars(4));
    expect(stars(4)).toBeGreaterThan(stars(3));
    expect(stars(1)).toBeGreaterThan(5);
    const { question, answer, questionEn, answerEn } = fake.question();
    expect(question).toMatch(/؟$/);
    expect(answer).toMatch(/\.$/);
    expect([questionEn, answerEn]).toEqual([englishOf(question), englishOf(answer)]);
    expect(MESSAGES).toContain(fake.message());
    expect(first(HEADLINES)).toContain(fake.headline());
    expect(first(EVENTS)).toContain(fake.event());
  });

  it('describes what is sold in sentences that are not said twice', () => {
    const fake = new ArabicFaker('أوصاف');
    expect(first(DESCRIPTIONS)).toContain(fake.description(1));
    for (const description of fake.times(100, () => fake.description(4))) {
      const said = description.match(/[^.]+\./g)!.map((sentence) => sentence.trim());
      expect(new Set(said).size).toBe(4);
      for (const sentence of said) expect(first(DESCRIPTIONS)).toContain(sentence);
    }
    expect(fake.description().match(/\./g)).toHaveLength(2);
  });

  it('makes codes as each is written, none twice, and none that is a shop’s or a person’s', () => {
    const fake = new ArabicFaker('رموز');
    const codes = fake.times(500, () => fake.code());
    expect(new Set(codes).size).toBe(500);
    for (const code of codes) expect(code).toMatch(/^[B-DF-HJ-NP-TV-XZ2-9]{6}$/);
    expect(fake.code(10)).toHaveLength(10);
    expect(fake.letters(3)).toMatch(/^[B-DF-HJ-NP-TV-XZ]{3}$/);

    const ids = fake.times(500, () => fake.uuid());
    expect(new Set(ids).size).toBe(500);
    for (const id of ids)
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

    for (const barcode of fake.times(200, () => fake.barcode())) {
      expect(barcode).toMatch(/^2\d{12}$/);
      const sum = [...barcode].reduce((all, digit, i) => all + Number(digit) * (i % 2 ? 3 : 1), 0);
      expect(sum % 10).toBe(0);
    }
    for (const ip of fake.times(100, () => fake.ip()))
      expect(ip).toMatch(
        /^(192\.0\.2|198\.51\.100|203\.0\.113)\.([1-9]\d?|1\d\d|2[0-4]\d|25[0-4])$/,
      );
    for (const mac of fake.times(100, () => fake.mac()))
      expect(mac).toMatch(/^00:00:5e:00:53:[0-9a-f]{2}$/);
    expect(fake.userAgent()).toMatch(/^Mozilla\/5\.0 \(/);
  });

  it('repeats a product, a title or a brand only once all have been given', () => {
    const fake = new ArabicFaker('المنتجات');
    const once = (count: number, make: () => string) =>
      expect(new Set(fake.times(count, make)).size).toBe(count);
    once(PRODUCTS.length, () => fake.product().name);
    once(SERVICES.length, () => fake.service().name);
    once(DISHES.length, () => fake.dish().name);
    once(TITLES.length, () => fake.title());
    once(NOTES.length, () => fake.note());
    once(SENTENCES.length, () => fake.sentence());
    once(DEPARTMENTS.length, () => fake.department());
    once(COMPANY_FIRST.length * COMPANY_SECOND.length, () => fake.brand());
    // Then again, in another order.
    const again = fake.times(PRODUCTS.length, () => fake.product().name);
    expect(new Set(again).size).toBe(PRODUCTS.length);
    expect(again).not.toEqual(fake.times(PRODUCTS.length, () => fake.product().name));
  });

  it('keeps money in halalas, and dates between the days asked for', () => {
    const fake = new ArabicFaker(12);
    for (const amount of fake.times(100, () => fake.money(5, 9))) {
      expect(amount).toBeGreaterThanOrEqual(500);
      expect(amount).toBeLessThanOrEqual(900);
    }
    const dates = fake.times(200, () => fake.date(TODAY, -2, 1)).sort();
    expect([...new Set(dates)]).toEqual(['2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11']);
    for (const at of fake.times(100, () => fake.instant(NOW, -1, 0))) {
      expect(at.getTime()).toBeGreaterThanOrEqual(NOW.getTime() - 86_400_000);
      expect(at.getTime()).toBeLessThanOrEqual(NOW.getTime());
    }
  });

  it('tells the time on a quarter of an hour, between the two it is given', () => {
    const fake = new ArabicFaker(15);
    const all = new Set(fake.times(200, () => fake.time('16:10', '17:00')));
    expect([...all].sort()).toEqual(['16:15', '16:30', '16:45', '17:00']);
    for (const time of fake.times(200, () => fake.time())) {
      expect(time).toMatch(/^\d\d:(00|15|30|45)$/);
      expect(time >= '08:00' && time <= '21:00').toBe(true);
    }
    expect(fake.time('00:00', '00:00')).toBe('00:00');
    expect(() => fake.time('8:00')).toThrow('Not a time of the day: 8:00');
    expect(() => fake.time('08:00', '24:00')).toThrow(RangeError);
    expect(() => fake.time('09:05', '09:10')).toThrow(RangeError);
  });

  it('tells a story in order', () => {
    const fake = new ArabicFaker(16);
    const [placed, ...later] = fake.timeline(NOW, 5, -10, 0);
    expect(later).toHaveLength(4);
    let last = placed;
    expect(last.getTime()).toBeGreaterThanOrEqual(NOW.getTime() - 10 * 86_400_000);
    for (const at of later) {
      expect(at.getTime()).toBeGreaterThanOrEqual(last.getTime());
      last = at;
    }
    expect(last.getTime()).toBeLessThanOrEqual(NOW.getTime());
  });

  it('makes appointments at hours people meet at, in Riyadh, each ending after it starts', () => {
    const fake = new ArabicFaker(14);
    // Past midnight in Riyadh, the day before in UTC: the days are Riyadh's.
    const now = new Date('2027-03-09T22:30:00.000Z');
    const all = fake.times(400, () => fake.appointment(now, -1, 1));
    const days = new Set<string>();
    for (const { startsAt, endsAt, minutes } of all) {
      const { date, time } = toBusinessParts(startsAt);
      days.add(date);
      expect(time).toMatch(/^(0[89]|1\d|2[01]):(00|15|30|45)$/);
      expect(time <= '21:00').toBe(true);
      expect(endsAt.getTime() - startsAt.getTime()).toBe(minutes * 60_000);
      expect(minutes).toBeGreaterThanOrEqual(30);
      expect(minutes).toBeLessThanOrEqual(180);
    }
    expect([...days].sort()).toEqual(['2027-03-09', '2027-03-10', '2027-03-11']);
  });

  it('leaves a field empty some of the time', () => {
    const fake = new ArabicFaker(13);
    const notes = fake.times(200, () => fake.maybe(() => fake.note()));
    expect(notes.filter((n) => n === null).length).toBeGreaterThan(30);
    expect(notes.filter((n) => n !== null).length).toBeGreaterThan(100);
    expect(fake.maybe(() => 'x', 1)).toBe('x');
    expect(fake.maybe(() => 'x', 0)).toBeNull();
  });

  it('counts what it makes', () => {
    const fake = new ArabicFaker();
    expect(fake.times(3, (i) => i)).toEqual([0, 1, 2]);
    expect(fake.times(0, (i) => i)).toEqual([]);
  });

  it('names a few it is told the count of, each of them there', () => {
    const fake = new ArabicFaker('اثنان');
    const [sender, receiver] = fake.times(2, () => fake.person());
    expectTypeOf(sender).toEqualTypeOf<Person>();
    expect(sender.name).not.toBe(receiver.name);
    const [first, second, third] = fake.distinct(3, () => fake.department());
    expectTypeOf(third).toEqualTypeOf<string>();
    expect(new Set([first, second, third]).size).toBe(3);
    const [placedAt, paidAt] = fake.timeline(NOW, 2, -10, 0);
    expectTypeOf(paidAt).toEqualTypeOf<Date>();
    expect(paidAt.getTime()).toBeGreaterThanOrEqual(placedAt.getTime());
    // Any other count is a list, as long as it turns out.
    expectTypeOf(fake.times(7, () => fake.person())).toEqualTypeOf<Person[]>();
    const count: number = fake.int(1, 5);
    expectTypeOf(fake.times(count, () => fake.person())).toEqualTypeOf<Person[]>();
  });
});

describe('englishOf', () => {
  it('says in English what a faker gave: a word, a title, a text', () => {
    const fake = new ArabicFaker('لغتان');
    expect(englishOf('المالية')).toBe('Finance');
    expect(englishOf('محاسبة')).toBe('Accountant');
    expect(englishOf('أثاث مكتبي')).toBe('Office Furniture');
    expect(englishOf('حي النرجس')).toBe('An Narjis District');
    expect(englishOf('سعودية')).toBe('Saudi');
    expect(englishOf('كورية جنوبية')).toBe('South Korean');
    const given = fake.times(40, () => [
      ...[fake.jobTitle(), fake.jobTitle('female'), fake.department(), fake.qualification()],
      ...[fake.major(), fake.specialty(), fake.relation(), fake.relation('female', 'child')],
      ...[fake.brand(), fake.company().activity, fake.unit(), fake.tag(), fake.color().name],
      ...[fake.title(), fake.event(), fake.headline(), fake.sentence()],
      ...[fake.paragraph(), fake.description(), fake.question().answer],
    ]);
    for (const text of given.flat()) expect(englishOf(text)).toMatch(/^[A-Z][A-Za-z' ,.:;?-]+$/);
  });

  it('keeps the sentences of a text, each after the one it came after', () => {
    expect(englishOf('إضافة جديدة هذا الشهر. سعر شامل ضريبة القيمة المضافة.')).toBe(
      'New this month. The price includes VAT.',
    );
  });

  it('says so when it is asked for what it does not have', () => {
    expect(() => englishOf('نورة')).toThrow('No English is kept for «نورة»');
  });
});
