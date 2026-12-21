import { pageTitle } from './seo';

/** The lengths search results show whole, in characters. */
export const SEO_LENGTHS = {
  title: { min: 30, max: 60 },
  description: { min: 70, max: 160 },
  /** Words below which a page has little to be found by. */
  words: 150,
} as const;

export interface SeoCheckInput {
  siteName: string;
  titlePattern?: string | null;
  /** Written for search; empty when the page's own title stands in. */
  seoTitle: string | null;
  title: string;
  /** Written for search; empty when `fallbackDescription` stands in. */
  seoDescription: string | null;
  /** The page's summary or first words. */
  fallbackDescription: string;
  /** Whether a shared link has a picture. */
  hasImage: boolean;
  /** Whether the page is written in the site's other language too. */
  translated: boolean;
  noindex: boolean;
  words: number;
  /** Pictures on the page nobody described. */
  imagesWithoutAlt: number;
}

export type SeoCheckCode =
  | 'TITLE_SHORT'
  | 'TITLE_LONG'
  | 'TITLE_GOOD'
  | 'DESCRIPTION_MISSING'
  | 'DESCRIPTION_AUTO'
  | 'DESCRIPTION_SHORT'
  | 'DESCRIPTION_LONG'
  | 'DESCRIPTION_GOOD'
  | 'IMAGE_MISSING'
  | 'IMAGE_GOOD'
  | 'TRANSLATION_MISSING'
  | 'TRANSLATION_GOOD'
  | 'WORDS_FEW'
  | 'WORDS_GOOD'
  | 'ALT_MISSING'
  | 'HIDDEN';

export interface SeoCheck {
  code: SeoCheckCode;
  level: 'bad' | 'warn' | 'good';
  /** The characters, words or pictures it counted. */
  count?: number;
}

const WORST_FIRST = { bad: 0, warn: 1, good: 2 } as const;

/**
 * How a page will do in search and when its link is shared, the most pressing first. Lengths are
 * of what will really show: the title in the site's pattern, and the summary where no description
 * was written.
 */
export function seoChecks(input: SeoCheckInput): SeoCheck[] {
  const checks: SeoCheck[] = [];
  const add = (code: SeoCheckCode, level: SeoCheck['level'], count?: number) =>
    checks.push({ code, level, ...(count === undefined ? {} : { count }) });

  const title = pageTitle(
    input.seoTitle?.trim() || input.title,
    input.siteName,
    input.titlePattern,
  );
  if (title.length < SEO_LENGTHS.title.min) add('TITLE_SHORT', 'warn', title.length);
  else if (title.length > SEO_LENGTHS.title.max) add('TITLE_LONG', 'warn', title.length);
  else add('TITLE_GOOD', 'good', title.length);

  const description = input.seoDescription?.trim() ?? '';
  if (!description)
    if (input.fallbackDescription.trim()) add('DESCRIPTION_AUTO', 'warn');
    else add('DESCRIPTION_MISSING', 'bad');
  else if (description.length < SEO_LENGTHS.description.min)
    add('DESCRIPTION_SHORT', 'warn', description.length);
  else if (description.length > SEO_LENGTHS.description.max)
    add('DESCRIPTION_LONG', 'warn', description.length);
  else add('DESCRIPTION_GOOD', 'good', description.length);

  add(input.hasImage ? 'IMAGE_GOOD' : 'IMAGE_MISSING', input.hasImage ? 'good' : 'warn');
  if (input.words < SEO_LENGTHS.words) add('WORDS_FEW', 'warn', input.words);
  else add('WORDS_GOOD', 'good', input.words);
  if (input.imagesWithoutAlt > 0) add('ALT_MISSING', 'warn', input.imagesWithoutAlt);
  if (input.translated) add('TRANSLATION_GOOD', 'good');
  else add('TRANSLATION_MISSING', 'warn');
  if (input.noindex) add('HIDDEN', 'warn');
  return checks.sort((a, b) => WORST_FIRST[a.level] - WORST_FIRST[b.level]);
}

/** Out of 100: a good check counts whole, a warning half. From 80 a page is in good shape. */
export function seoScore(checks: readonly Pick<SeoCheck, 'level'>[]): number {
  if (checks.length === 0) return 0;
  const points = checks.reduce(
    (n, c) => n + (c.level === 'good' ? 1 : c.level === 'warn' ? 0.5 : 0),
    0,
  );
  return Math.round((points / checks.length) * 100);
}

export const seoLevel = (score: number): SeoCheck['level'] =>
  score >= 80 ? 'good' : score >= 50 ? 'warn' : 'bad';
