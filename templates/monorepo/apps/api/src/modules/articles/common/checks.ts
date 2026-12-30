import { blocksToText, seoChecks, seoScore, type Block } from '@rawasi/cms';
import { searchKey } from '@rawasi/shared';
import { SECTIONS } from '../../cms/common/sections';
import { unknownFigures } from './figures';

/** What may be wrong with an article: any of them, and it waits for a person. */
export const ISSUES = [
  'BLOCKS_INVALID',
  'TOO_SHORT',
  'TOO_SIMILAR',
  'COPIED_SOURCE',
  'FIGURES_UNKNOWN',
  'FORBIDDEN_WORDS',
  'NO_LINKS',
  'WEAK_SEO',
  'TRANSLATION_FAILED',
] as const;
export type IssueCode = (typeof ISSUES)[number];
export interface Issue {
  code: IssueCode;
  /** Which: the figures, the words, the other article's title. */
  detail: string | null;
}
/** As it is kept on the article: in which of its languages. */
export interface FoundIssue extends Issue {
  locale: string;
}

export interface Draft {
  title: string;
  summary: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
  blocks: Block[];
}

/** A post already on the site (or written and waiting): what a new one must not repeat. */
export interface Existing {
  title: string;
  searchText: string;
}

export interface CheckContext {
  least: number;
  /** All it was written from: figures are looked for here. */
  facts: string;
  /** The outside page's own words, when it was written from one. */
  source: string | null;
  existing: readonly Existing[];
  never: readonly string[];
  /** Whether it was given pages of the site to link to. */
  linkable: boolean;
  seo: { siteName: string; titlePattern: string | null; hasImage: boolean; translated: boolean };
}

/** From this score its search details are good enough to go out unseen. */
const SEO_LEAST = 65;
/** The part of an article's phrases found in another (of five words), or in its source (of eight). */
const SAME = 0.25;
const COPIED = 0.06;
const SAME_TITLE = 0.7;

const wordsOf = (text: string) =>
  searchKey(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

function phrases(text: string, size: number): Set<string> {
  const all = wordsOf(text);
  const out = new Set<string>();
  for (let i = 0; i + size <= all.length; i += 1) out.add(all.slice(i, i + size).join(' '));
  return out;
}

/** How much of `text` is in `other`, by phrases of `size` words: 0 to 1. */
export function shared(text: string, other: string, size: number): number {
  const mine = phrases(text, size);
  if (mine.size === 0) return 0;
  const theirs = phrases(other, size);
  let same = 0;
  for (const p of mine) if (theirs.has(p)) same += 1;
  return same / mine.size;
}

/** Whether two titles are of one article: most of their words are the same. */
export function sameTitle(a: string, b: string): boolean {
  const mine = new Set(wordsOf(a).filter((w) => w.length > 2));
  const theirs = new Set(wordsOf(b).filter((w) => w.length > 2));
  if (Math.min(mine.size, theirs.size) < 2) return searchKey(a) === searchKey(b);
  const both = [...mine].filter((w) => theirs.has(w)).length;
  return both / (mine.size + theirs.size - both) >= SAME_TITLE;
}

/** Words with «ال» and what is joined to it off, so «ضمان» finds «الضمان». */
const bareWords = (text: string) =>
  wordsOf(text).map((w) => w.replace(/^(وال|بال|كال|فال|لل|ال)(?=\p{L}{3})/u, ''));

/** Whether a phrase is among the words, its last one by its start: «مضمون» finds «مضمونة». */
function holds(words: readonly string[], phrase: readonly string[]): boolean {
  if (phrase.length === 0) return false;
  const last = phrase.at(-1)!;
  return words.some((_, i) =>
    phrase.every((p, j) => {
      const w = words[i + j] ?? '';
      return w === p || (j === phrase.length - 1 && last.length >= 4 && w.startsWith(last));
    }),
  );
}

export const bodyText = (d: Pick<Draft, 'blocks'>) => blocksToText(d.blocks, SECTIONS);
const LINK = /\]\(\//;

/** Every rule an article keeps, judged here and not by the model that wrote it. */
export function check(draft: Draft, c: CheckContext): Issue[] {
  const body = bodyText(draft);
  const all = [draft.title, draft.summary, draft.seoTitle, draft.seoDescription, body].join('\n');
  const words = body.split(/\s+/).filter(Boolean).length;
  const issues: Issue[] = [];
  const add = (code: IssueCode, detail: string | null = null) => issues.push({ code, detail });

  if (words < c.least) add('TOO_SHORT', String(words));
  const twin = c.existing.find(
    (e) => sameTitle(draft.title, e.title) || shared(body, e.searchText, 5) >= SAME,
  );
  if (twin) add('TOO_SIMILAR', twin.title);
  if (c.source && shared(body, c.source, 8) >= COPIED) add('COPIED_SOURCE');
  const figures = unknownFigures(all, c.facts);
  if (figures.length > 0) add('FIGURES_UNKNOWN', figures.slice(0, 8).join('، '));
  const written = bareWords(all);
  const said = c.never.filter((n) => holds(written, bareWords(n)));
  if (said.length > 0) add('FORBIDDEN_WORDS', said.join('، '));
  if (c.linkable && !JSON.stringify(draft.blocks).match(LINK)) add('NO_LINKS');
  const score = seoScore(
    seoChecks({
      siteName: c.seo.siteName,
      titlePattern: c.seo.titlePattern,
      seoTitle: draft.seoTitle,
      title: draft.title,
      seoDescription: draft.seoDescription,
      fallbackDescription: draft.summary,
      hasImage: c.seo.hasImage,
      translated: c.seo.translated,
      noindex: false,
      words,
      imagesWithoutAlt: 0,
    }),
  );
  if (score < SEO_LEAST) add('WEAK_SEO', String(score));
  return issues;
}
