import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type {
  ISiteKnowledgeRepository,
  PublishedAt,
  PublishedRow,
  Source,
} from './site-knowledge.interface';

const fields = { id: true, slug: true, title: true, excerpt: true, searchText: true } as const;
const newest = [{ publishedAt: 'desc' as const }, { id: 'desc' as const }];
const open = ({ locale, now }: PublishedAt) => ({
  locale,
  status: 'published' as const,
  publishedAt: { lte: now },
  noindex: false,
});

@Injectable()
export class SiteKnowledgeRepository implements ISiteKnowledgeRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(source: Source, q: PublishedAt & { words: readonly string[]; take: number }) {
    const words = q.words.map((w) => ({ searchText: { contains: w } }));
    return this.rows(source, { ...open(q), ...(words.length ? { OR: words } : {}) }, q.take);
  }

  async one(source: Source, by: { id: string } | { slug: string }, q: PublishedAt) {
    const [row] = await this.rows(source, { ...open(q), ...by }, 1);
    return row ?? null;
  }

  private async rows(
    source: Source,
    where: ReturnType<typeof open> & Record<string, unknown>,
    take: number,
  ): Promise<PublishedRow[]> {
    if (source === 'posts') {
      const posts = await this.prisma.cmsPost.findMany({
        where,
        select: fields,
        orderBy: newest,
        take,
      });
      return posts.map((r) => ({ ...r, source, folder: null, isHome: false }));
    }
    const pages = await this.prisma.cmsPage.findMany({
      where: {
        ...where,
        // rawasi:feature marketing
        // A campaign's page speaks to its campaign, not to everyone.
        marketing: { is: null },
        // rawasi:end marketing
      },
      select: {
        ...fields,
        folder: true,
        homeOf: { select: { id: true } },
        translationOf: { select: { homeOf: { select: { id: true } } } },
      },
      orderBy: newest,
      take,
    });
    return pages.map(({ homeOf, translationOf, ...r }) => ({
      ...r,
      source,
      isHome: homeOf.length > 0 || !!translationOf?.homeOf.length,
    }));
  }
}
