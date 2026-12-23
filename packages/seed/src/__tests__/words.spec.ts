import { describe, expect, it } from 'vitest';
import { BOTH } from '../english';
import { COUNTRIES, SAUDI_CITIES, SAUDI_REGIONS } from '../places';
import { DISTRICTS, LARGE_CITIES, POSTAL_ZONES, STREETS } from '../words/addresses';
import { BANKS } from '../words/banks';
import { ACTIVITIES, COMPANY_FIRST, COMPANY_KINDS, COMPANY_SECOND } from '../words/companies';
import { COURSE_KINDS, COURSES } from '../words/courses';
import { DISH_KINDS, DISHES } from '../words/dishes';
import { FAMILY_NAMES, FEMALE_NAMES, MALE_NAMES } from '../words/names';
import { MAJORS, QUALIFICATIONS, RELATIONS, SPECIALTIES } from '../words/people';
import { PRODUCT_KINDS, PRODUCTS } from '../words/products';
import { PROPERTIES } from '../words/properties';
import { SERVICE_KINDS, SERVICES } from '../words/services';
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
} from '../words/texts';
import { CAR_COLORS, COLORS, FILES, MIME_TYPES, TAGS, TILES, UNITS } from '../words/things';
import { PLATE_LETTERS, PLATE_WORDS, VEHICLE_KINDS, VEHICLES } from '../words/vehicles';
import { COMMON_COUNTRIES, DEPARTMENTS, JOBS } from '../words/work';

const first = (pairs: readonly (readonly [string, ...unknown[]])[]) => pairs.map(([ar]) => ar);

const LISTS: Record<string, readonly string[]> = {
  MALE_NAMES: first(MALE_NAMES),
  FEMALE_NAMES: first(FEMALE_NAMES),
  FAMILY_NAMES: first(FAMILY_NAMES),
  COMPANY_KINDS: first(COMPANY_KINDS),
  COMPANY_FIRST: first(COMPANY_FIRST),
  COMPANY_SECOND: first(COMPANY_SECOND),
  ACTIVITIES: first(ACTIVITIES),
  DISTRICTS: first(DISTRICTS),
  STREETS: first(STREETS),
  JOBS_MALE: JOBS.map(([male]) => male),
  JOBS_FEMALE: JOBS.map(([, female]) => female),
  DEPARTMENTS: first(DEPARTMENTS),
  RELATIONS: RELATIONS.flatMap(([male, female]) => [male, female]),
  QUALIFICATIONS: first(QUALIFICATIONS),
  MAJORS: first(MAJORS),
  SPECIALTIES: first(SPECIALTIES),
  BANKS: first(BANKS),
  PRODUCTS: first(PRODUCTS),
  PRODUCT_KINDS: Object.keys(PRODUCT_KINDS),
  SERVICES: first(SERVICES),
  SERVICE_KINDS: Object.keys(SERVICE_KINDS),
  DISHES: first(DISHES),
  DISH_KINDS: Object.keys(DISH_KINDS),
  COURSES: first(COURSES),
  COURSE_KINDS: Object.keys(COURSE_KINDS),
  PROPERTIES: first(PROPERTIES),
  VEHICLES: VEHICLES.map(([make, , model]) => `${make} ${model}`),
  VEHICLE_KINDS: Object.keys(VEHICLE_KINDS),
  PLATE_WORDS,
  COLORS: first(COLORS),
  UNITS: first(UNITS),
  TAGS: first(TAGS),
  FILES: first(FILES),
  TITLES: first(TITLES),
  EVENTS: first(EVENTS),
  HEADLINES: first(HEADLINES),
  NOTES,
  SENTENCES: first(SENTENCES),
  DESCRIPTIONS: first(DESCRIPTIONS),
  MESSAGES,
  QUESTIONS: first(QUESTIONS),
  ANSWERS: QUESTIONS.map(([, answer]) => answer),
  REVIEWS: REVIEWS.flat(),
};

describe('the words', () => {
  for (const [name, words] of Object.entries(LISTS))
    it(`${name}: Arabic, tidy and none twice`, () => {
      expect(words.length).toBeGreaterThan(0);
      expect(new Set(words).size).toBe(words.length);
      for (const word of words)
        expect(word).toMatch(/^[\u0621-\u0652]+(،? [\u0621-\u0652]+)*[.؟]?$/);
    });

  it('writes every name in English too', () => {
    const pairs = [
      ...MALE_NAMES,
      ...FEMALE_NAMES,
      ...FAMILY_NAMES,
      ...COMPANY_KINDS,
      ...COMPANY_FIRST,
      ...COMPANY_SECOND,
    ];
    for (const [, en] of pairs) expect(en).toMatch(/^[A-Z][a-z]+$/);
    for (const [, en] of ACTIVITIES) expect(en).toMatch(/^[A-Z][A-Za-z ]+$/);
  });

  it('says each thing one way in English, a sentence where the Arabic is one', () => {
    const said = new Map<string, string>();
    for (const [ar, en] of BOTH) {
      expect(en).toMatch(/^[A-Z][A-Za-zãé' ,:;-]+[.?]?$/);
      expect([ar, /[.?]$/.exec(en)?.[0]]).toEqual([
        ar,
        ar.endsWith('.') ? '.' : ar.endsWith('؟') ? '?' : undefined,
      ]);
      expect([ar, said.get(ar) ?? en]).toEqual([ar, en]);
      said.set(ar, en);
    }
    // Whoever writes something writes it in one language.
    const inArabic = ['FILES', 'NOTES', 'MESSAGES', 'REVIEWS', 'BANKS', 'VEHICLES', 'PLATE_WORDS'];
    const namesOfTheirOwn = /_NAMES$|^COMPANY_/;
    for (const [name, words] of Object.entries(LISTS))
      if (!inArabic.includes(name) && !namesOfTheirOwn.test(name))
        for (const word of words) expect(said.has(word), `${name}: ${word}`).toBe(true);
  });

  it('ends every sentence, so any can follow any other', () => {
    for (const [sentence] of [...SENTENCES, ...DESCRIPTIONS]) expect(sentence).toMatch(/\.$/);
    for (const message of MESSAGES) expect(message).toMatch(/[.؟]$/);
    for (const [question, answer] of QUESTIONS)
      expect([question.at(-1), answer.at(-1)]).toEqual(['؟', '.']);
  });

  it('sells each thing between two prices, in a kind that has others', () => {
    for (const list of [PRODUCTS, SERVICES, DISHES]) {
      const kinds = list.map(([, , category]) => category);
      for (const [, , category, from, to] of list) {
        expect(kinds.filter((kind) => kind === category).length).toBeGreaterThan(1);
        expect(from).toBeGreaterThan(0);
        expect(to).toBeGreaterThan(from);
      }
    }
    for (const [, , , , , minutes] of SERVICES) expect(minutes % 15).toBe(0);
    for (const [, , , hours, price] of COURSES)
      for (const [from, to] of [hours, price]) expect(to).toBeGreaterThan(from);
    for (const [, , area, rooms, metre] of PROPERTIES) {
      for (const [from, to] of [area, metre]) expect(to).toBeGreaterThan(from);
      expect(rooms[1]).toBeGreaterThanOrEqual(rooms[0]);
      // In halalas it stays within what an `Int` column holds.
      expect(area[1] * metre[1] * 100).toBeLessThan(2 ** 31);
    }
  });

  it('writes a plate in the 17 letters one has, and in no Latin word to be sorry for', () => {
    expect(Object.keys(PLATE_LETTERS)).toHaveLength(17);
    expect(new Set(Object.values(PLATE_LETTERS)).size).toBe(17);
    for (const word of PLATE_WORDS) {
      expect(word).toHaveLength(3);
      const latin = [...word].map((letter) => PLATE_LETTERS[letter]);
      expect(latin).not.toContain(undefined);
      for (const read of [latin.join(''), latin.reverse().join('')])
        expect(read).not.toMatch(/SEX|ASS|BJ|DUD|SUK|KKK|GUN|DED|NUT|NUD|TUR|BUT|VAG/);
    }
  });

  it('knows each colour, bank and file by what a program reads of it', () => {
    for (const [, nameEn, hex] of COLORS) {
      expect(nameEn).toMatch(/^[A-Z][a-z]+( [a-z]+)?$/);
      expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(CAR_COLORS).toHaveLength(10);
    for (const tile of TILES) expect(tile).toMatch(/^[0-9a-f]{6}$/);
    for (const [, nameEn, swift] of BANKS) {
      expect(nameEn).toMatch(/^[A-Z][A-Za-z ]+$/);
      // Four letters of its own, the country, and two of the place.
      expect(swift).toMatch(/^[A-Z]{4}SA[A-Z]{2}$/);
    }
    expect(new Set(BANKS.map(([, , swift]) => swift)).size).toBe(BANKS.length);
    for (const [, extension] of FILES) expect(MIME_TYPES[extension]).toMatch(/^[a-z]+\/[a-z.-]+$/);
    for (const [, makeEn, , modelEn] of VEHICLES)
      expect(`${makeEn} ${modelEn}`).toMatch(/^[A-Z][A-Za-z]+ [A-Z][A-Za-z -]+$/);
  });

  it('puts every job in a department that is there', () => {
    for (const [, , , department] of JOBS) expect(first(DEPARTMENTS)).toContain(department);
  });

  it('names cities and countries that are there, and a postal zone for every region', () => {
    for (const code of LARGE_CITIES) expect(SAUDI_CITIES.map((c) => c.code)).toContain(code);
    for (const code of COMMON_COUNTRIES) expect(COUNTRIES.map((c) => c.code)).toContain(code);
    expect(Object.keys(POSTAL_ZONES).sort()).toEqual(SAUDI_REGIONS.map((r) => r.code).sort());
  });
});
