import {
  isSaudiIban,
  isSaudiId,
  normalizeSaudiMobile,
  toBusinessParts,
  validateNationalAddress,
} from '@rawasi/shared';
import { describe, expect, it } from 'vitest';
import { ArabicFaker } from '../faker';
import { COUNTRIES, SAUDI_CITIES, SAUDI_REGIONS } from '../places';
import { COMPANY_FIRST, COMPANY_SECOND } from '../words/companies';
import { FEMALE_NAMES, MALE_NAMES } from '../words/names';
import { PRODUCTS } from '../words/products';
import { NOTES, SENTENCES, TITLES } from '../words/texts';
import { DEPARTMENTS } from '../words/work';

const TODAY = '2027-03-10';
const NOW = new Date('2027-03-10T09:00:00.000Z');

describe('ArabicFaker', () => {
  it('makes the same data for the same seed', () => {
    const make = (seed: number) => {
      const fake = new ArabicFaker(seed);
      return [
        fake.times(3, () => fake.person()),
        fake.company(),
        fake.address(),
        fake.product(),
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
      expect(person.nameEn).toMatch(/^[A-Z][a-z]+ Al[a-z]+$/);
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
    expect(fake.email('Noura Alqahtani')).toBe('noura.alqahtani3@example.com');
    expect(fake.email('نورة')).toBe('user@example.com');
    expect(fake.email()).toMatch(/^[a-z]+\.[a-z]+@example\.com$/);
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
    }
  });

  it('makes national addresses in real cities, the postal code of their zone', () => {
    const fake = new ArabicFaker(8);
    for (const address of fake.times(300, () => fake.address())) {
      expect(validateNationalAddress(address)).toEqual({});
      const region = SAUDI_REGIONS.find((r) => r.name === address.region)!;
      const city = SAUDI_CITIES.find((c) => c.name === address.city && c.region === region.code)!;
      expect(Math.abs(address.lat - city.lat)).toBeLessThanOrEqual(0.031);
      expect(Math.abs(address.lng - city.lng)).toBeLessThanOrEqual(0.031);
    }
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
    expect(fake.jobTitle()).not.toBe('');
    expect(new Set(fake.times(300, () => fake.jobTitle('female')))).toContain('محاسبة');
    expect(new Set(fake.times(300, () => fake.jobTitle('male')))).toContain('محاسب');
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

  it('repeats a product, a title or a brand only once all have been given', () => {
    const fake = new ArabicFaker('المنتجات');
    const once = (count: number, make: () => string) =>
      expect(new Set(fake.times(count, make)).size).toBe(count);
    once(PRODUCTS.length, () => fake.product().name);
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
});
