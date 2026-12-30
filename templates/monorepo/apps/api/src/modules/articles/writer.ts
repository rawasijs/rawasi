import { Inject, Injectable } from '@nestjs/common';
import { runAssistant, type AiMessage } from '@rawasi/ai';
import { SITE_CONTACTS, type Block } from '@rawasi/cms';
import { businessToday, type Locale } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { ENV, type Env } from '../../config/env';
import { cleanTags } from '../cms/common/content';
import {
  CMS_POSTS_SERVICE,
  type ICmsPostsService,
} from '../cms/posts/interfaces/posts.service.interface';
import type { CmsPostDto } from '../cms/posts/dto/post.dto';
import { CMS_SEO_SERVICE, type ICmsSeoService } from '../cms/seo/interfaces/seo.service.interface';
import { AiCalls } from '../ai/ai-calls';
import {
  ARTICLES_REPOSITORY,
  type ArticleRow,
  type IArticlesRepository,
} from './interfaces/articles.interface';
import { SiteKnowledge, type SiteContacts } from '../site-knowledge/site-knowledge';
import { check, type CheckContext, type Draft, type FoundIssue, type Issue } from './common/checks';
import { readable, readDraft, SAVE_ARTICLE } from './common/draft';
import { WORDS, type PlanSettings } from './common/plan';
import { ArticleError, blockedNow, problemOf, refusal } from './common/problems';
import { toFix, translatorPrompt, writerPrompt } from './common/prompt';
import { ArticleIdeas, type Material } from './ideas';

/** An article whole in one answer, thinking included; and the time it takes, unwatched. */
const MAX_TOKENS = 16_000;
const TIMEOUT_MS = 240_000;
/** What one answer usually takes, kept aside from the month's limit until it comes. */
const EXPECTED = { inputTokens: 15_000, outputTokens: 8_000 };
/** How many times the model is asked: once, and once more to put right what did not pass. */
const TRIES = 2;
/** Titles of ours it is told, so it looks for another angle. */
const TITLES = 60;

interface Task {
  system: string;
  /** What it is written from, as JSON. */
  input: Record<string, unknown>;
  links: ReadonlySet<string>;
  judge: (draft: Draft) => Promise<Issue[]>;
}
interface Written {
  draft: Draft;
  issues: Issue[];
}

const user = (text: string): AiMessage => ({ role: 'user', content: [{ type: 'text', text }] });
const CONTACTS: readonly string[] = Object.values(SITE_CONTACTS);
/** The same page in English; a way to reach us has one address in both. */
const english = (path: string) =>
  path.startsWith('/en/') || CONTACTS.includes(path) ? path : `/en${path}`;
/** A name inside a link's words closes no bracket. */
const inLink = (text: string) =>
  text
    .replace(/[[\]()*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Writes an article: what it is about, the model's text, the checks the API makes of it, the post,
 * and the decision, to publish it or to leave it for a person.
 */
@Injectable()
export class ArticleWriter {
  constructor(
    @Inject(ARTICLES_REPOSITORY) private readonly repo: IArticlesRepository,
    @Inject(CMS_POSTS_SERVICE) private readonly posts: ICmsPostsService,
    @Inject(CMS_SEO_SERVICE) private readonly seo: ICmsSeoService,
    private readonly ideas: ArticleIdeas,
    private readonly knowledge: SiteKnowledge,
    private readonly ai: AiCalls,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  /** Whether it waits for a person now: it was not published, by its checks or by the plan. */
  async write(article: ArticleRow): Promise<{ waits: boolean; title: string }> {
    // Asked before anything is read or an idea is taken: the reason is told as it is.
    const blocked = blockedNow(await this.ai.status('articles'));
    if (blocked) throw refusal(blocked);
    const plan = await this.repo.plan();
    const before = article.postId ? await this.posts.get(article.postId) : null;
    if (before?.status === 'published') return this.leave(article, before);

    const locale: Locale = before
      ? (before.locale as Locale)
      : plan.language === 'en'
        ? 'en'
        : 'ar';
    const [material, contacts, search, existing] = await Promise.all([
      this.ideas.materialFor(article, plan, locale),
      this.knowledge.contacts(locale),
      this.seo.settings(),
      this.repo.existing(locale, article.postId),
    ]);
    const titlePattern = search.titlePattern ?? null;
    const both = locale === 'ar' && (plan.language === 'both' || !!before?.translations.length);
    const site = siteOf(material, contacts, locale);
    const previous = before && {
      title: before.title,
      summary: before.summary,
      body: before.blocks as Block[],
    };
    const facts = [
      material.about,
      ...site.flatMap((s) => [s.title, s.text]),
      material.source?.text ?? '',
      plan.instructions,
      article.note ?? '',
      businessToday(this.now()),
      // The contacts are ours to give: a phone in an article is no invented figure.
      contacts.phone ?? '',
      contacts.whatsapp ?? '',
    ].join('\n');
    const context: CheckContext = {
      least: WORDS[plan.length].least,
      facts,
      source: material.source?.text ?? null,
      existing,
      never: plan.never,
      linkable: site.length > 0,
      seo: { siteName: contacts.siteName, titlePattern, hasImage: false, translated: both },
    };
    const picture = (draft: Draft) => this.picture(draft, material);
    const written = await this.ask({
      system: writerPrompt({
        locale,
        siteName: contacts.siteName,
        company: contacts.description,
        titlePattern,
        words: WORDS[plan.length],
        plan,
      }),
      input: {
        about: material.about,
        site: site.map((s) => ({ ...s, link: readable(s.link) })),
        source: material.source,
        today: businessToday(this.now()),
        written: existing.slice(0, TITLES).map((e) => e.title),
        ...(previous ? { previous, note: article.note ?? 'Write it again, better.' } : {}),
      },
      links: new Set(site.map((s) => s.link)),
      judge: async (draft) =>
        check(draft, {
          ...context,
          seo: { ...context.seo, hasImage: !!(before?.cover ?? (await picture(draft))) },
        }),
    });
    if (!written) throw new ArticleError('NOT_WRITTEN');

    const cover = before?.cover?.id ?? (await picture(written.draft));
    const post = await this.save(article, plan, written.draft, {
      before,
      locale,
      cover,
      categoryId: locale === 'en' ? plan.categoryEnId : plan.categoryId,
      source: material.source,
    });
    const issues: FoundIssue[] = written.issues.map((i) => ({ ...i, locale }));
    if (both)
      issues.push(
        ...(await this.translate(post, written.draft, plan, { context, site, cover, material })),
      );
    await this.repo.written(article.id, { postId: post.id, issues });

    // Asked for again by a person: they see it before it goes out, its post deleted since or not.
    if (plan.mode !== 'automatic' || issues.length > 0 || before || article.asks > 1)
      return { waits: true, title: post.title };
    await this.publish(post.id);
    return { waits: false, title: post.title };
  }

  /** Publishes the post and its translation, whoever decided it. */
  async publish(postId: string): Promise<void> {
    const post = await this.posts.publish(postId, {});
    for (const t of post.translations) if (t.status === 'draft') await this.posts.publish(t.id, {});
  }

  /** Published by hand while it waited to be written again: it stays as people read it. */
  private async leave(article: ArticleRow, post: CmsPostDto) {
    const issues = article.issues as unknown as FoundIssue[];
    await this.repo.written(article.id, { postId: post.id, issues });
    return { waits: false, title: post.title };
  }

  /** The best of its tries, with what is still wrong with it; null when it handed nothing over. */
  private async ask(task: Task): Promise<Written | null> {
    const messages = [user(JSON.stringify(task.input))];
    let best: Written | null = null;
    for (let tried = 0; tried < TRIES; tried += 1) {
      const got: Written[] = [];
      try {
        const answer = await this.ai.with(
          'articles',
          (model, onUsage) =>
            runAssistant({
              model,
              system: task.system,
              messages,
              tools: [SAVE_ARTICLE],
              // One call: what it hands over is judged, and asked for again only when it did not pass.
              maxTurns: 1,
              maxTokens: MAX_TOKENS,
              onUsage,
              isReadOnly: () => true,
              execute: async (_, input) => ({
                text: await this.taken(task, input, got),
                isError: false,
              }),
            }),
          { timeoutMs: TIMEOUT_MS, expect: EXPECTED },
        );
        if (answer.stopped === 'refused') break;
        const last = got.at(-1);
        if (last) messages.push(...answer.newMessages);
        else messages.push(user('Call save_article once, with the whole article.'));
      } catch (e) {
        // The first is there: what was wrong with it is told to whoever reads it.
        if (best) break;
        throw e;
      }
      for (const w of got) if (!best || w.issues.length <= best.issues.length) best = w;
      if (best?.issues.length === 0) break;
    }
    return best;
  }

  /** What the model handed over, read and judged; and what it is told of it. */
  private async taken(task: Task, input: Record<string, unknown>, got: Written[]) {
    const read = readDraft(input, { allowed: task.links, siteUrl: this.env.SITE_URL });
    if (!read) return 'It has no title or no body: call save_article with the whole article.';
    const issues = await task.judge(read.draft);
    if (!read.valid) issues.unshift({ code: 'BLOCKS_INVALID', detail: null });
    got.push({ draft: read.draft, issues });
    return toFix(issues);
  }

  private async save(
    article: ArticleRow,
    plan: PlanSettings,
    draft: Draft,
    o: {
      before: CmsPostDto | null;
      locale: Locale;
      cover: string | null;
      categoryId: string | null;
      source: Material['source'];
      translationOfId?: string;
    },
  ): Promise<CmsPostDto> {
    const content = {
      title: draft.title,
      summary: draft.summary || null,
      seoTitle: draft.seoTitle || null,
      seoDescription: draft.seoDescription || null,
      blocks: [...draft.blocks, ...credit(o.source, o.locale)] as CmsPostDto['blocks'],
      coverId: o.cover,
    };
    if (o.before) {
      const { id, version, status } = o.before;
      const saved = await this.posts.update(id, { ...content, version }, plan.authorId);
      // Rejected, then asked for again: it waits once more.
      return status === 'archived' ? this.posts.unpublish(id) : saved;
    }
    return this.posts.create(
      {
        ...content,
        locale: o.locale,
        tags: cleanTags([...plan.tags, ...draft.tags]),
        categoryId: o.categoryId,
        translationOfId: o.translationOfId ?? null,
      },
      plan.authorId,
      // The article's own id: a job that ran again finds the post it made.
      o.translationOfId ? undefined : article.id,
    );
  }

  /** The English of an Arabic article, as a post linked to it; and what is wrong with it. */
  private async translate(
    original: CmsPostDto,
    draft: Draft,
    plan: PlanSettings,
    o: { context: CheckContext; site: Site; cover: string | null; material: Material },
  ): Promise<FoundIssue[]> {
    const locale: Locale = 'en';
    const kept = original.translations.find((t) => t.locale === locale);
    const failed: FoundIssue[] = [{ code: 'TRANSLATION_FAILED', detail: null, locale }];
    try {
      const [before, existing, contacts] = await Promise.all([
        kept ? this.posts.get(kept.id) : null,
        this.repo.existing(locale, kept?.id ?? null),
        this.knowledge.contacts(locale),
      ]);
      if (before?.status === 'published') return [];
      // A post's address is its language's own; every other page is the same under `/en`.
      const links = o.site.map((s) => s.link).filter((l) => !l.startsWith('/blog/'));
      const article = JSON.stringify(draft).replace(
        /\]\((\/[^)\s]*)\)/g,
        (_, path: string) => `](${english(path)})`,
      );
      const { titlePattern, hasImage } = o.context.seo;
      const voice = {
        locale,
        siteName: contacts.siteName,
        company: contacts.description,
        titlePattern,
      };
      const written = await this.ask({
        system: translatorPrompt(voice),
        input: { article: JSON.parse(article) as unknown, links: links.map(english) },
        links: new Set(links.map(english)),
        judge: (d) =>
          Promise.resolve(
            check(d, {
              ...o.context,
              least: Math.round(o.context.least * 0.8),
              facts: `${o.context.facts}\n${JSON.stringify(draft)}`,
              existing,
              linkable: false,
              seo: { ...voice, hasImage: hasImage || !!o.cover, translated: true },
            }),
          ),
      });
      if (!written) return failed;
      const id = original.id;
      await this.save({ id } as ArticleRow, plan, written.draft, {
        before,
        locale,
        cover: o.cover,
        categoryId: plan.categoryEnId,
        source: o.material.source,
        translationOfId: id,
      });
      return written.issues.map((i) => ({ ...i, locale }));
    } catch (e) {
      // The Arabic one is written: it waits, and this is said beside it.
      if (problemOf(e) === null) throw e;
      return failed;
    }
  }

  /** A picture of ours: of what it is about, or of what it links to; the one posts show least. */
  private async picture(draft: Draft, material: Material): Promise<string | null> {
    const body = JSON.stringify(draft.blocks);
    const linked = material.related.filter((r) => body.includes(`](${r.link})`));
    let best: { id: string; uses: number } | null = null;
    for (const { ref } of [...(material.main ? [material.main] : []), ...linked])
      for (const p of await this.repo.pictures(ref)) if (!best || p.uses < best.uses) best = p;
    return best?.id ?? null;
  }
}

type Site = { title: string; link: string; text: string }[];

/** What the site says of it, as the model reads it: only what may be said, and linked to. */
const siteOf = (m: Material, contacts: SiteContacts, locale: Locale): Site => [
  ...[...(m.main ? [m.main] : []), ...m.related].map(({ title, link, text }) => ({
    title,
    link,
    text,
  })),
  ...(contacts.whatsapp
    ? [
        locale === 'en'
          ? { title: 'WhatsApp', link: SITE_CONTACTS.whatsapp, text: 'Write to our team.' }
          : { title: 'واتساب', link: SITE_CONTACTS.whatsapp, text: 'مراسلة فريقنا مباشرة.' },
      ]
    : []),
];

/** Where its facts came from, under it. */
function credit(source: Material['source'], locale: Locale): Block[] {
  if (!source) return [];
  const name = inLink(source.name) || new URL(source.url).host;
  const url = source.url.replaceAll('(', '%28').replaceAll(')', '%29');
  return [
    { type: 'paragraph', text: `${locale === 'en' ? 'Source' : 'المصدر'}: [${name}](${url})` },
  ];
}
