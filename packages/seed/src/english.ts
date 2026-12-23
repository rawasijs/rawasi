import { COUNTRIES } from './places';
import { DISTRICTS, STREETS } from './words/addresses';
import { ACTIVITIES, BRANDS } from './words/companies';
import { COURSE_KINDS, COURSES } from './words/courses';
import { DISH_KINDS, DISHES } from './words/dishes';
import { MAJORS, QUALIFICATIONS, RELATIONS, SPECIALTIES } from './words/people';
import { PRODUCT_KINDS, PRODUCTS } from './words/products';
import { PROPERTIES } from './words/properties';
import { SERVICE_KINDS, SERVICES } from './words/services';
import { DESCRIPTIONS, EVENTS, HEADLINES, QUESTIONS, SENTENCES, TITLES } from './words/texts';
import { COLORS, TAGS, UNITS } from './words/things';
import { VEHICLE_KINDS } from './words/vehicles';
import { DEPARTMENTS, JOBS, womansNationality } from './words/work';

const named = [PRODUCTS, SERVICES, DISHES, COURSES, PROPERTIES, COLORS].flatMap((list) =>
  list.map(([ar, en]) => [ar, en] as const),
);

/** What a faker says that an app shows in both languages, the Arabic first. */
export const BOTH: readonly (readonly [ar: string, en: string])[] = [
  ...named,
  ...[PRODUCT_KINDS, SERVICE_KINDS, DISH_KINDS, COURSE_KINDS, VEHICLE_KINDS].flatMap((kinds) =>
    Object.entries(kinds),
  ),
  ...[BRANDS, ACTIVITIES, DEPARTMENTS, QUALIFICATIONS, MAJORS, SPECIALTIES].flat(),
  ...JOBS.flatMap(([male, female, en]) => [[male, en] as const, [female, en] as const]),
  ...RELATIONS.flatMap(([male, female, maleEn, femaleEn]) => [
    [male, maleEn] as const,
    [female, femaleEn] as const,
  ]),
  ...COUNTRIES.flatMap(({ nationality, nationalityEn }) =>
    nationality === null || nationalityEn === null
      ? []
      : [
          [nationality, nationalityEn] as const,
          [womansNationality(nationality), nationalityEn] as const,
        ],
  ),
  ...[DISTRICTS, STREETS, UNITS, TAGS].flat(),
  ...[TITLES, EVENTS, HEADLINES, SENTENCES, DESCRIPTIONS].flat(),
  ...QUESTIONS.flatMap(([question, answer, questionEn, answerEn]) => [
    [question, questionEn] as const,
    [answer, answerEn] as const,
  ]),
];
const ENGLISH: ReadonlyMap<string, string> = new Map(BOTH);

/**
 * The English of what an `ArabicFaker` gave in Arabic, for a record an app shows in both:
 *
 *   const name = faker.department(); // «المالية»
 *   return { nameAr: name, nameEn: englishOf(name) }; // `Finance`
 *
 * A word, a title or a text (`description`, `paragraph`). Whoever has a name of their own has its
 * English beside it (`person.nameEn`, `city.nameEn`), and what a person writes (a note, a message,
 * a review) is in Arabic alone: this throws for either.
 */
export function englishOf(arabic: string): string {
  return arabic
    .split(/(?<=[.؟]) /)
    .map((part) => {
      const english = ENGLISH.get(part);
      if (english === undefined) throw new RangeError(`No English is kept for «${part}»`);
      return english;
    })
    .join(' ');
}
