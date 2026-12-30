import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import { holding } from '../../common/authority';
import { textList, upserting } from '../../database/engine';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import type { CmsArticle as Article, Prisma } from '../../generated/prisma';
import type { ArticleState } from './dto/articles.dto';
import type { IArticlesRepository, IdeaFields } from './interfaces/articles.interface';
import { USUAL_PLAN, type PlanSettings } from './common/plan';

const PLAN = 'plan';
const COVER_WIDTH = 900;
const named = { select: { id: true, name: true } } as const;
const row = {
  source: { select: { name: true } },
  post: {
    select: {
      id: true,
      title: true,
      status: true,
      publishedAt: true,
      translations: { select: { id: true, status: true } },
    },
  },
} as const;

/** What a state is, by the article and its post: `stateOf` says the same of one row. */
const STATE: Record<ArticleState, Prisma.CmsArticleWhereInput> = {
  writing: { status: 'writing' },
  failed: { status: 'failed' },
  waiting: { status: 'written', post: { status: 'draft' } },
  published: { status: 'written', post: { status: 'published' } },
  rejected: {
    status: 'written',
    OR: [{ postId: null }, { post: { status: 'archived' } }],
  },
};

/** Posts a new one is compared with: the newest, more than a blog of years holds. */
const EXISTING = 600;
const NO_IDEA = { origin: null, sourceId: null, ideaKey: null, ideaTitle: null, ideaUrl: null };
const dateOf = (day: string) => new Date(`${day}T00:00:00Z`);

@Injectable()
export class ArticlesRepository implements IArticlesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async plan() {
    const saved = await this.prisma.cmsArticlePlan.findUnique({
      where: { id: PLAN },
      include: { category: named, categoryEn: named, author: named },
    });
    if (!saved) return { ...USUAL_PLAN, category: null, categoryEn: null, author: null, pages: [] };
    const pageIds = textList(saved.pageIds);
    const pages = await this.prisma.cmsPage.findMany({
      where: { id: { in: pageIds } },
      select: { id: true, title: true, locale: true },
    });
    return {
      ...saved,
      mode: saved.mode as PlanSettings['mode'],
      language: saved.language as PlanSettings['language'],
      length: saved.length as PlanSettings['length'],
      days: Array.isArray(saved.days) ? saved.days.filter((d) => typeof d === 'number') : [],
      never: textList(saved.never),
      tags: textList(saved.tags),
      // One deleted since is no longer picked.
      pageIds: pageIds.filter((id) => pages.some((p) => p.id === id)),
      pages: pageIds.flatMap((id) => pages.find((p) => p.id === id) ?? []),
    };
  }

  async savePlan(plan: PlanSettings) {
    await upserting(() =>
      this.prisma.cmsArticlePlan.upsert({
        where: { id: PLAN },
        create: { id: PLAN, ...plan },
        update: plan,
      }),
    );
  }

  async arePages(ids: readonly string[]) {
    return (await this.prisma.cmsPage.count({ where: { id: { in: [...ids] } } })) === ids.length;
  }

  async categoryIn(id: string, locale: string) {
    return (await this.prisma.cmsCategory.count({ where: { id, locale } })) > 0;
  }

  async isStaff(userId: string) {
    const where = { id: userId, isActive: true };
    return (await this.prisma.user.count({ where })) > 0;
  }

  async sourcesPage(q: { skip: number; take: number }) {
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.cmsArticleSource.findMany({
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        ...q,
      }),
      this.prisma.cmsArticleSource.count(),
    ]);
    return { rows, total };
  }

  activeSources() {
    return this.prisma.cmsArticleSource.findMany({
      where: { isActive: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  source(id: string) {
    return this.prisma.cmsArticleSource.findUnique({ where: { id } });
  }

  addSource(data: Parameters<IArticlesRepository['addSource']>[0]) {
    return this.prisma.cmsArticleSource.create({ data });
  }

  updateSource(id: string, data: Parameters<IArticlesRepository['updateSource']>[1]) {
    return this.prisma.cmsArticleSource.update({ where: { id }, data });
  }

  async removeSource(id: string) {
    await this.prisma.cmsArticleSource.delete({ where: { id } });
  }

  async sourceRead(id: string, d: Parameters<IArticlesRepository['sourceRead']>[1]) {
    // Removed while it was read: nothing to say.
    await this.prisma.cmsArticleSource.updateMany({
      where: { id },
      data: { lastReadAt: d.at, ideas: d.ideas, problem: d.problem, skipped: d.skipped },
    });
  }

  async findPage(q: { state?: ArticleState; search?: string; skip: number; take: number }) {
    const where: Prisma.CmsArticleWhereInput = {
      AND: [
        q.state ? STATE[q.state] : {},
        q.search ? { post: { searchText: { contains: searchKey(q.search) } } } : {},
      ],
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.cmsArticle.findMany({
        where,
        include: row,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.cmsArticle.count({ where }),
    ]);
    return { rows, total };
  }

  find(id: string) {
    return this.prisma.cmsArticle.findUnique({ where: { id }, include: row });
  }

  ask({ topic, at }: { topic: string | null; at: Date }) {
    return this.prisma.cmsArticle.create({
      data: { topic, origin: topic ? 'asked' : null, askedAt: at, createdAt: at },
      select: { id: true },
    });
  }

  async askPlanned(day: string, slot: number, at: Date) {
    // Two instances at the same turn of the clock: the day's place is taken once.
    try {
      const { id } = await this.prisma.cmsArticle.create({
        data: { day: dateOf(day), slot, askedAt: at, createdAt: at },
        select: { id: true },
      });
      return id;
    } catch (e) {
      if (isUniqueViolation(e)) return null;
      throw e;
    }
  }

  async slots(day: string) {
    const rows = await this.prisma.cmsArticle.findMany({
      where: { day: dateOf(day) },
      select: { slot: true },
    });
    return rows.flatMap((r) => (r.slot === null ? [] : [r.slot]));
  }

  async asksSince(since: Date) {
    const { _sum } = await this.prisma.cmsArticle.aggregate({
      where: { askedAt: { gte: since } },
      _sum: { asks: true },
    });
    return _sum.asks ?? 0;
  }

  async askAgain(
    id: string,
    seen: Pick<Article, 'status' | 'askedAt'>,
    note: string | null,
    at: Date,
  ) {
    const { count } = await this.prisma.cmsArticle.updateMany({
      where: { id, status: seen.status, askedAt: seen.askedAt },
      data: {
        status: 'writing',
        note,
        problem: null,
        askedAt: at,
        claimedAt: null,
        asks: { increment: 1 },
      },
    });
    return count === 1;
  }

  async claim(id: string, at: Date, stale: Date) {
    const { count } = await this.prisma.cmsArticle.updateMany({
      where: {
        id,
        status: 'writing',
        OR: [{ claimedAt: null }, { claimedAt: { lt: stale } }],
      },
      data: { claimedAt: at },
    });
    if (count === 0) return null;
    const article = await this.find(id);
    // Its post was made and the process stopped before that was kept: the post is its own.
    if (article?.postId !== null || (await this.prisma.cmsPost.count({ where: { id } })) === 0)
      return article;
    await this.prisma.cmsArticle.update({ where: { id }, data: { postId: id } });
    return this.find(id);
  }

  async release(id: string) {
    await this.prisma.cmsArticle.updateMany({ where: { id }, data: { claimedAt: null } });
  }

  async reserve(id: string, idea: IdeaFields) {
    try {
      await this.prisma.cmsArticle.update({ where: { id }, data: idea });
      return true;
    } catch (e) {
      if (isUniqueViolation(e)) return false;
      throw e;
    }
  }

  async written(id: string, d: Parameters<IArticlesRepository['written']>[1]) {
    await this.prisma.cmsArticle.update({
      where: { id },
      data: {
        status: 'written',
        postId: d.postId,
        issues: d.issues as unknown as Prisma.InputJsonValue,
        problem: null,
        claimedAt: null,
      },
    });
  }

  async failed(...[id, problem, o]: Parameters<IArticlesRepository['failed']>) {
    await this.prisma.cmsArticle.updateMany({
      where: { id, status: 'writing' },
      data: {
        // One written before is still there, as it was.
        status: o.hasPost ? 'written' : 'failed',
        problem,
        claimedAt: null,
        ...(o.hasPost || o.keepIdea ? {} : NO_IDEA),
      },
    });
  }

  unfinished() {
    return this.prisma.cmsArticle.findMany({
      where: { status: 'writing' },
      select: { id: true, askedAt: true, claimedAt: true },
      orderBy: [{ askedAt: 'asc' }, { id: 'asc' }],
    });
  }

  async failedToday(day: Date, exceptId: string) {
    const where = { day, status: 'failed' as const, id: { not: exceptId } };
    return (await this.prisma.cmsArticle.count({ where })) > 0;
  }

  async usedKeys(keys: readonly string[]) {
    const rows = await this.prisma.cmsArticle.findMany({
      where: { ideaKey: { in: [...keys] } },
      select: { ideaKey: true },
    });
    return new Set(rows.flatMap((r) => r.ideaKey ?? []));
  }

  async lastUsed() {
    const [bySource, own] = await Promise.all([
      this.prisma.cmsArticle.groupBy({
        by: ['sourceId'],
        where: { sourceId: { not: null } },
        _max: { askedAt: true },
      }),
      this.prisma.cmsArticle.aggregate({ where: { origin: 'site' }, _max: { askedAt: true } }),
    ]);
    const used = new Map<string, Date>();
    for (const r of bySource)
      if (r.sourceId && r._max.askedAt) used.set(r.sourceId, r._max.askedAt);
    if (own._max.askedAt) used.set('site', own._max.askedAt);
    return used;
  }

  async pages(picked: readonly string[], q: { locale: string; unused: boolean }) {
    const ids = [...picked];
    if (ids.length === 0) return [];
    // One picked in a language stands for the same page in the other.
    const rows = await this.prisma.cmsPage.findMany({
      where: {
        locale: q.locale,
        OR: [
          { id: { in: ids } },
          { translationOfId: { in: ids } },
          { translations: { some: { id: { in: ids } } } },
        ],
      },
      select: { id: true, translationOfId: true, translations: { select: { id: true } } },
    });
    // In the order they were picked.
    const place = new Map(
      rows.map((r) => {
        const of = [r.id, r.translationOfId, ...r.translations.map((t) => t.id)];
        return [r.id, ids.findIndex((id) => of.includes(id))] as const;
      }),
    );
    const found = rows.map((r) => r.id).sort((a, b) => place.get(a)! - place.get(b)!);
    if (!q.unused) return found;
    const used = await this.usedKeys(found.map((id) => `pages:${id}`));
    return found.filter((id) => !used.has(`pages:${id}`));
  }

  existing(locale: string, exceptId: string | null) {
    return this.prisma.cmsPost.findMany({
      where: { locale, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { title: true, searchText: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: EXISTING,
    });
  }

  async pictures(ref: string) {
    const [kind, id] = ref.split(':') as [string, string | undefined];
    if (!id) return [];
    const picked = { where: { id }, select: { coverId: true, mediaIds: true } } as const;
    const entry =
      kind === 'posts'
        ? await this.prisma.cmsPost.findUnique(picked)
        : await this.prisma.cmsPage.findUnique(picked);
    if (!entry) return [];
    // A photo wide enough to stand above an article: not an icon, a logo or an SVG.
    const photos = await this.prisma.cmsMedia.findMany({
      where: {
        id: { in: [...(entry.coverId ? [entry.coverId] : []), ...textList(entry.mediaIds)] },
        mime: { startsWith: 'image/', not: 'image/svg+xml' },
        width: { gte: COVER_WIDTH },
      },
      select: { id: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const uses = await this.prisma.cmsPost.groupBy({
      by: ['coverId'],
      where: { coverId: { in: photos.map((p) => p.id) } },
      _count: { _all: true },
    });
    const of = new Map(uses.map((u) => [u.coverId, u._count._all]));
    return photos.map((p) => ({ id: p.id, uses: of.get(p.id) ?? 0 }));
  }

  holders(keys: readonly string[]) {
    return this.prisma.user.findMany({
      where: { isActive: true, ...holding(keys) },
      select: { id: true, email: true, locale: true },
    });
  }
}
