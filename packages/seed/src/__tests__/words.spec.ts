import { describe, expect, it } from 'vitest';
import { COUNTRIES, SAUDI_CITIES, SAUDI_REGIONS } from '../places';
import { DISTRICTS, LARGE_CITIES, POSTAL_ZONES, STREETS } from '../words/addresses';
import { ACTIVITIES, COMPANY_FIRST, COMPANY_KINDS, COMPANY_SECOND } from '../words/companies';
import { FAMILY_NAMES, FEMALE_NAMES, MALE_NAMES } from '../words/names';
import { PRODUCTS } from '../words/products';
import { NOTES, SENTENCES, TITLES } from '../words/texts';
import { COMMON_COUNTRIES, DEPARTMENTS, JOB_TITLES } from '../words/work';

const first = (pairs: readonly (readonly [string, ...unknown[]])[]) => pairs.map(([ar]) => ar);

const LISTS: Record<string, readonly string[]> = {
  MALE_NAMES: first(MALE_NAMES),
  FEMALE_NAMES: first(FEMALE_NAMES),
  FAMILY_NAMES: first(FAMILY_NAMES),
  COMPANY_KINDS: first(COMPANY_KINDS),
  COMPANY_FIRST: first(COMPANY_FIRST),
  COMPANY_SECOND: first(COMPANY_SECOND),
  ACTIVITIES: first(ACTIVITIES),
  DISTRICTS,
  STREETS,
  JOB_TITLES_MALE: JOB_TITLES.map(([male]) => male),
  JOB_TITLES_FEMALE: JOB_TITLES.map(([, female]) => female),
  DEPARTMENTS,
  PRODUCTS: first(PRODUCTS),
  TITLES,
  NOTES,
  SENTENCES,
};

describe('the words', () => {
  for (const [name, words] of Object.entries(LISTS))
    it(`${name}: Arabic, tidy and none twice`, () => {
      expect(words.length).toBeGreaterThan(0);
      expect(new Set(words).size).toBe(words.length);
      for (const word of words) expect(word).toMatch(/^[\u0621-\u0652]+( [\u0621-\u0652]+)*\.?$/);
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

  it('ends every sentence, so any can follow any other', () => {
    for (const sentence of SENTENCES) expect(sentence.endsWith('.')).toBe(true);
  });

  it('sells each product between two prices', () => {
    for (const [, category, from, to] of PRODUCTS) {
      expect(category).not.toBe('');
      expect(from).toBeGreaterThan(0);
      expect(to).toBeGreaterThan(from);
    }
  });

  it('names cities and countries that are there, and a postal zone for every region', () => {
    for (const code of LARGE_CITIES) expect(SAUDI_CITIES.map((c) => c.code)).toContain(code);
    for (const code of COMMON_COUNTRIES) expect(COUNTRIES.map((c) => c.code)).toContain(code);
    expect(Object.keys(POSTAL_ZONES).sort()).toEqual(SAUDI_REGIONS.map((r) => r.code).sort());
  });
});
