import { Inject, Injectable } from '@nestjs/common';
import { blocksToText } from '@rawasi/cms';
import { searchKey, truncateText, type Locale } from '@rawasi/shared';
import { sitePath } from '../cms/common/content';
import { SECTIONS } from '../cms/common/sections';
import {
  CMS_SITE_SERVICE,
  type ICmsSiteService,
} from '../cms/site/interfaces/site.service.interface';
import {
  SITE_KNOWLEDGE_REPOSITORY,
  type ISiteKnowledgeRepository,
  type PublishedAt,
  type PublishedRow,
  type Source,
} from './site-knowledge.interface';

/** Something the site publishes, as a model reads it. */
export interface Found {
  /** `pages:<id>`: what its whole text is asked for by. */
  ref: string;
  title: string;
  link: string;
  text: string;
}

/** What the visitor is reading. */
export interface PageOn {
  source: Source;
  id: string;
  ref: string;
  title: string;
}

/** Whose site it is and how they are reached, as its settings say. */
export interface SiteContacts {
  siteName: string;
  description: string | null;
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  offices: { name: string; address: string | null; phone: string | null; mapUrl: string }[];
  /** The staff closed the site: its visitors read a sign. */
  isClosed: boolean;
}

const MAX_WORDS = 8;
/** How many of each source are weighed, and how many are answered. */
const PER_SOURCE = 25;
const ANSWERED = 8;
const SHORT = 700;
const WHOLE = 8000;

/** The words to look for, as the tables keep them; «ال» and its joins left off, so «الخدمات» finds «خدمات». */
export function wordsOf(query: string): string[] {
  const words = searchKey(query)
    .split(/[^\p{L}\p{N}]+/u)
    .map((w) => w.replace(/^(وال|بال|كال|فال|لل|ال)(?=\p{L}{3})/u, ''))
    .filter((w) => w.length >= 3);
  return [...new Set(words)].slice(0, MAX_WORDS);
}

/** The words around the first one found: what a long page says of it, not only how it begins. */
function around(text: string, words: readonly string[]): string {
  const lines = text.split('\n').filter(Boolean);
  const at = lines.findIndex((l) => {
    const key = searchKey(l);
    return words.some((w) => key.includes(w));
  });
  return truncateText(lines.slice(Math.max(0, at)).join('\n'), SHORT);
}

/**
 * What the site shows its visitors, looked up for a model: published only, by the same rules as the
 * site itself. Nothing here can reach a draft, a message, a setting or an account.
 */
@Injectable()
export class SiteKnowledge {
  constructor(
    @Inject(SITE_KNOWLEDGE_REPOSITORY) private readonly repo: ISiteKnowledgeRepository,
    @Inject(CMS_SITE_SERVICE) private readonly site: ICmsSiteService,
  ) {}

  async contacts(locale: Locale): Promise<SiteContacts> {
    const s = await this.site.details(locale);
    return {
      siteName: s.name,
      description: s.description,
      whatsapp: s.whatsapp,
      phone: s.phone,
      email: s.email,
      address: s.address,
      offices: s.offices,
      isClosed: s.options.closed.enabled,
    };
  }

  /**
   * The page at this address, or null: looked up, never taken from the address itself, which is the
   * visitor's to write.
   */
  async pageAt(path: string | undefined, q: PublishedAt): Promise<PageOn | null> {
    const parts = readable(path ?? '')
      .split('/')
      .filter(Boolean);
    if (parts[0] === 'en') parts.shift();
    const [first, second, ...rest] = parts;
    if (!first || rest.length > 0) return null;
    // `/services/<slug>` is a page in a folder: its slug is its own whatever the folder.
    const source: Source = second && first === 'blog' ? 'posts' : 'pages';
    const row = await this.repo.one(source, { slug: second ?? first }, q);
    return row && { source, id: row.id, ref: refOf(row), title: row.title };
  }

  /** What matches best; with no word to look for, the newest of each. */
  async search(q: PublishedAt & { query: string; source?: string }): Promise<Found[]> {
    const words = wordsOf(q.query);
    const sources = (await this.sources(q.locale)).filter((s) => !q.source || s === q.source);
    const rows = (
      await Promise.all(sources.map((s) => this.repo.find(s, { ...q, words, take: PER_SOURCE })))
    ).flat();
    const score = (r: PublishedRow) => {
      const title = searchKey(r.title);
      // What answers more of the question comes first; among equals, what is called by its words.
      return words.reduce(
        (n, w) => n + (title.includes(w) ? 11 : r.searchText.includes(w) ? 10 : 0),
        0,
      );
    };
    const best = rows
      .map((r) => ({ r, n: score(r) }))
      .sort((a, b) => b.n - a.n)
      .slice(0, ANSWERED);
    return Promise.all(
      best.map(async ({ r }) => ({
        ...found(r, q.locale),
        text: words.length ? around(await this.textOf(r, q.locale), words) : r.excerpt,
      })),
    );
  }

  /** One thing's whole text, by its `ref`; null when it is not there or not published. */
  async read(ref: string, q: PublishedAt, most = WHOLE): Promise<Found | null> {
    const [source, id] = ref.split(':') as [Source, string | undefined];
    if (!id || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null;
    if (!(await this.sources(q.locale)).includes(source)) return null;
    const row = await this.repo.one(source, { id }, q);
    if (!row) return null;
    const text = truncateText(await this.textOf(row, q.locale), most);
    return { ...found(row, q.locale), text };
  }

  /** A blog the staff closed has nothing to show. */
  private async sources(locale: Locale): Promise<Source[]> {
    const { options } = await this.site.details(locale);
    const isOpen = options.pages.find((p) => p.key === 'blog')?.enabled ?? true;
    return isOpen ? ['pages', 'posts'] : ['pages'];
  }

  /** What the page shows a visitor, by the site's own route; its excerpt once it is taken away. */
  private async textOf(row: PublishedRow, locale: Locale): Promise<string> {
    try {
      const { summary, blocks } =
        row.source === 'pages'
          ? await this.site.page(locale, row.slug)
          : await this.site.post(locale, row.slug);
      return [summary, blocksToText(blocks, SECTIONS)].filter(Boolean).join('\n');
    } catch {
      return row.excerpt;
    }
  }
}

/** An address as it is kept: browsers send Arabic ones percent-encoded. */
function readable(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

const refOf = (r: PublishedRow) => `${r.source}:${r.id}`;
const found = (r: PublishedRow, locale: Locale) => ({
  ref: refOf(r),
  title: r.title,
  link: r.isHome
    ? locale === 'ar'
      ? '/'
      : `/${locale}`
    : sitePath(r.source === 'pages' ? 'page' : 'post', locale, r.slug, r.folder),
});
