import { Inject, Injectable } from '@nestjs/common';
import { hashToken } from '@rawasi/server';
import { searchKey, truncateText, type Locale } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { textList } from '../../database/engine';
import type { CmsArticleSource as ArticleSource } from '../../generated/prisma';
import {
  ARTICLES_REPOSITORY,
  type ArticleRow,
  type IArticlesRepository,
  type IdeaFields,
} from './interfaces/articles.interface';
import { SiteKnowledge, type Found } from '../site-knowledge/site-knowledge';
import { sameTitle } from './common/checks';
import { readFeed, readPage } from './common/markup';
import type { PlanSettings } from './common/plan';
import { ArticleError, type SourceProblem } from './common/problems';
import { Outside, OutsideError } from '../../common/outside';

/** All an article is written from. */
export interface Material {
  about: string;
  /** The thing of the site's it is about, when it is about one. */
  main: Found | null;
  /** What else the site says of it, to say and to link to. */
  related: Found[];
  /** The outside page, when it comes from one. */
  source: { name: string; url: string; text: string } | null;
}

/** An idea of a source, not looked into yet. */
interface Idea {
  key: string;
  title: string;
  url: string | null;
  /** What its source said of it already. */
  text: string;
}

/** Fewer characters than this give an article nothing to say. */
const THIN = 250;
const OUTSIDE_THIN = 500;
const OUTSIDE_MAX = 12_000;
/** Running text from which a page is an article of its own, not a list of others. */
const PAGE_PROSE = 1200;
/** Ideas of one source looked into before the next source has its turn. */
const TRIES = 4;
const RELATED = 6;
const FEW = 3;
/** What is said of a page only linked to. */
const SHORT = 700;
const KEPT_SKIPPED = 300;
/** News older than this is not news. */
const OLD_MS = 180 * 86_400_000;
const TRACKING = /^(utm_\w+|fbclid|gclid|mc_\w+)$/i;

/** An address as one idea, however it was shared: its hash, since one may be longer than an index takes. */
export function urlKey(address: string): string {
  const url = new URL(address);
  for (const name of [...url.searchParams.keys()])
    if (TRACKING.test(name)) url.searchParams.delete(name);
  url.hash = '';
  return `url:${hashToken(`${url.host}${url.pathname.replace(/\/+$/, '')}${url.search}`)}`;
}

/** What to write about next, and what is known of it. */
@Injectable()
export class ArticleIdeas {
  constructor(
    @Inject(ARTICLES_REPOSITORY) private readonly repo: IArticlesRepository,
    private readonly knowledge: SiteKnowledge,
    private readonly outside: Outside,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  /**
   * What the article is about: what it was about before, the topic typed for it, or the next idea,
   * which is its own from here on.
   */
  async materialFor(article: ArticleRow, plan: PlanSettings, locale: Locale): Promise<Material> {
    if (article.topic) return this.onTopic(article.topic, plan, locale);
    if (article.ideaKey) return this.again(article, plan, locale);
    const found = await this.next(article.id, plan, locale);
    if (!found) throw new ArticleError('NO_IDEAS');
    return found;
  }

  /** What a source has that no article was written of, and what is wrong with it: kept on it. */
  async read(source: ArticleSource): Promise<Idea[]> {
    let ideas: Idea[] = [];
    let problem: SourceProblem | null = null;
    try {
      ideas = await this.fresh(source, await this.ideasOf(source));
      if (ideas.length === 0) problem = 'NOTHING_NEW';
    } catch (e) {
      if (!(e instanceof OutsideError)) throw e;
      problem = e.code;
    }
    await this.keep(source, ideas.length, problem);
    return ideas;
  }

  /** Each source has its turn, the one used longest ago first; the site's own pages are one of them. */
  private async next(id: string, plan: PlanSettings, locale: Locale): Promise<Material | null> {
    const [sources, used] = await Promise.all([this.repo.activeSources(), this.repo.lastUsed()]);
    const at = (name: string) => used.get(name)?.getTime() ?? 0;
    const turns: { at: number; take: () => Promise<Material | null> }[] = sources.map((s) => ({
      at: at(s.id),
      take: () => this.fromSource(id, s, plan, locale),
    }));
    if (plan.pageIds.length > 0)
      turns.push({ at: at('site'), take: () => this.fromPages(id, plan, locale) });
    for (const turn of turns.sort((a, b) => a.at - b.at)) {
      const material = await turn.take();
      if (material) return material;
    }
    return null;
  }

  private async fromPages(
    id: string,
    plan: PlanSettings,
    locale: Locale,
  ): Promise<Material | null> {
    for (const page of await this.repo.pages(plan.pageIds, { locale, unused: true })) {
      const key = `pages:${page}`;
      const main = await this.main(key, locale);
      // It has nothing on its page yet: its turn comes once it does.
      if (!main || main.text.length < THIN) continue;
      const idea = { origin: 'site', sourceId: null, ideaUrl: null } as const;
      if (await this.repo.reserve(id, { ...idea, ideaKey: key, ideaTitle: main.title }))
        return this.around(main.title, plan, locale, { main });
    }
    return null;
  }

  private async fromSource(
    id: string,
    source: ArticleSource,
    plan: PlanSettings,
    locale: Locale,
  ): Promise<Material | null> {
    const ideas = await this.read(source);
    const thin: string[] = [];
    let found: Material | null = null;
    let tried = 0;
    for (const idea of ideas.slice(0, TRIES)) {
      tried += 1;
      const text = idea.url ? await this.textAt(idea.url, idea.text) : '';
      if (text === null) {
        thin.push(idea.key);
        continue;
      }
      const fields: IdeaFields = {
        origin: source.kind,
        sourceId: source.id,
        ideaKey: idea.key,
        ideaTitle: idea.title,
        ideaUrl: idea.url,
      };
      if (!(await this.repo.reserve(id, fields))) continue;
      found = await this.around(idea.title, plan, locale, {
        source: idea.url ? { name: source.name, url: idea.url, text } : null,
      });
      break;
    }
    if (tried > 0) {
      const left = ideas.length - tried;
      source.skipped = [...textList(source.skipped), ...thin].slice(-KEPT_SKIPPED);
      await this.keep(source, left, left > 0 || found ? null : 'NOTHING_NEW');
    }
    return found;
  }

  private keep(source: ArticleSource, ideas: number, problem: SourceProblem | null) {
    const skipped = textList(source.skipped);
    return this.repo.sourceRead(source.id, { at: this.now(), ideas, problem, skipped });
  }

  private async ideasOf(source: ArticleSource): Promise<Idea[]> {
    if (source.kind === 'topics')
      return textList(source.topics).map((t) => ({
        key: `topic:${hashToken(searchKey(t))}`,
        title: t,
        url: null,
        text: '',
      }));
    const page = await this.outside.read(source.url!);
    const items = readFeed(page.text);
    if (items) {
      const oldest = this.now().getTime() - OLD_MS;
      return items
        .filter((i) => !i.at || i.at.getTime() > oldest)
        .sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0))
        .map((i) => ({ key: urlKey(i.url), title: i.title, url: i.url, text: i.text }));
    }
    const read = readPage(page.text, page.url);
    if (read.prose < PAGE_PROSE && read.links.length > 0)
      return read.links.map((l) => ({ key: urlKey(l.url), title: l.title, url: l.url, text: '' }));
    if (read.text.length < OUTSIDE_THIN) throw new OutsideError('NOT_READABLE');
    return [
      { key: urlKey(page.url), title: read.title || source.name, url: page.url, text: read.text },
    ];
  }

  /** Those not written from, not found empty, and not what the site has an article of already. */
  private async fresh(source: ArticleSource, ideas: Idea[]): Promise<Idea[]> {
    const once = [...new Map(ideas.map((i) => [i.key, i])).values()];
    const [used, ar, en] = await Promise.all([
      this.repo.usedKeys(once.map((i) => i.key)),
      this.repo.existing('ar', null),
      this.repo.existing('en', null),
    ]);
    const titles = [...ar, ...en].map((e) => e.title);
    const skipped = new Set(textList(source.skipped));
    return once.filter(
      (i) => !used.has(i.key) && !skipped.has(i.key) && !titles.some((t) => sameTitle(t, i.title)),
    );
  }

  /** An outside page's words, with what its feed said of it; null when there is too little. */
  private async textAt(url: string, known: string): Promise<string | null> {
    let text = known;
    if (known.length < PAGE_PROSE)
      try {
        const page = await this.outside.read(url);
        const read = readPage(page.text, page.url).text;
        if (read.length > known.length) text = read;
      } catch (e) {
        // What the feed said may be enough.
        if (!(e instanceof OutsideError)) throw e;
      }
    return text.length < OUTSIDE_THIN ? null : truncateText(text, OUTSIDE_MAX);
  }

  /** The material of an article written before, read again: it may have changed since. */
  private async again(article: ArticleRow, plan: PlanSettings, locale: Locale): Promise<Material> {
    const title = article.ideaTitle ?? '';
    if (article.origin === 'site') {
      const main = await this.main(article.ideaKey!, locale);
      if (!main) throw new ArticleError('SOURCE_UNREADABLE');
      return this.around(main.title, plan, locale, { main });
    }
    if (!article.ideaUrl) return this.onTopic(title, plan, locale);
    const text =
      (await this.textAt(article.ideaUrl, '')) ??
      (await this.textAt(article.ideaUrl, await this.saidOf(article)));
    if (text === null) throw new ArticleError('SOURCE_UNREADABLE');
    const name = article.source?.name ?? new URL(article.ideaUrl).host;
    return this.around(title, plan, locale, { source: { name, url: article.ideaUrl, text } });
  }

  /** What its feed says of it, where its own page does not open. */
  private async saidOf(article: ArticleRow): Promise<string> {
    const source = article.sourceId ? await this.repo.source(article.sourceId) : null;
    if (source?.kind !== 'link') return '';
    try {
      return (await this.ideasOf(source)).find((i) => i.key === article.ideaKey)?.text ?? '';
    } catch (e) {
      if (!(e instanceof OutsideError)) throw e;
      return '';
    }
  }

  private onTopic(topic: string, plan: PlanSettings, locale: Locale) {
    return this.around(topic, plan, locale, {});
  }

  private main(key: string, locale: Locale): Promise<Found | null> {
    return this.knowledge.read(key, { locale, now: this.now() });
  }

  private async around(
    about: string,
    plan: PlanSettings,
    locale: Locale,
    of: Partial<Pick<Material, 'main' | 'source'>>,
  ): Promise<Material> {
    const now = this.now();
    const main = of.main ?? null;
    const related = (await this.knowledge.search({ query: about, locale, now }))
      .filter((f) => f.ref !== main?.ref)
      .slice(0, RELATED);
    // Few pages of ours name it: those the team picked, to know the site by and to link to.
    const pages = () => related.filter((r) => r.ref.startsWith('pages:')).length;
    if (pages() < FEW) {
      const known = new Set([main?.ref, ...related.map((r) => r.ref)]);
      for (const page of await this.repo.pages(plan.pageIds, { locale, unused: false })) {
        if (pages() >= FEW) break;
        const key = `pages:${page}`;
        const found = known.has(key) ? null : await this.main(key, locale);
        if (found) related.push({ ...found, text: truncateText(found.text, SHORT) });
      }
    }
    return { about, main, related, source: of.source ?? null };
  }
}
