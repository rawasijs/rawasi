import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma';
import { upserting } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type { ContentKind } from './content';
import type { MediaRow } from './media-urls';

export const CMS_CONTENT_REPOSITORY = Symbol('CMS_CONTENT_REPOSITORY');

export interface RevisionRow {
  id: string;
  version: number;
  snapshot: Prisma.JsonValue;
  createdAt: Date;
  author: { id: string; name: string } | null;
}

export interface NewRevision {
  kind: ContentKind;
  entryId: string;
  version: number;
  snapshot: Prisma.InputJsonValue;
  authorId: string | null;
  /** When that version was saved. */
  createdAt: Date;
}

/** What pages and posts share: the media they show, their old addresses, their history. */
export interface ICmsContentRepository {
  /** The media library's rows among these ids. */
  media(ids: readonly string[], db?: Db): Promise<MediaRow[]>;
  /** The entry an old address leads to now, if any. */
  oldSlug(
    kind: ContentKind,
    locale: string,
    slug: string,
    db?: Db,
  ): Promise<{ pageId: string | null; postId: string | null } | null>;
  /** Remembers an address an entry had: it leads to the entry from now on. */
  keepOldSlug(
    kind: ContentKind,
    locale: string,
    slug: string,
    entryId: string,
    db?: Db,
  ): Promise<void>;
  /** The address is an entry's own again: it no longer leads anywhere else. */
  releaseOldSlug(kind: ContentKind, locale: string, slug: string, db?: Db): Promise<void>;
  addRevision(revision: NewRevision, db?: Db): Promise<void>;
  /** Keeps the newest `keep` revisions of an entry. */
  pruneRevisions(kind: ContentKind, entryId: string, keep: number, db?: Db): Promise<void>;
  revisions(
    kind: ContentKind,
    entryId: string,
    q: { skip: number; take: number },
  ): Promise<{ rows: RevisionRow[]; total: number }>;
  revision(kind: ContentKind, entryId: string, id: string): Promise<RevisionRow | null>;
  deleteRevisions(kind: ContentKind, entryId: string, db?: Db): Promise<void>;
}

const revisionSelect = {
  id: true,
  version: true,
  snapshot: true,
  createdAt: true,
  author: { select: { id: true, name: true } },
} as const;

@Injectable()
export class CmsContentRepository implements ICmsContentRepository {
  constructor(private readonly prisma: PrismaService) {}

  media(ids: readonly string[], db: Db = this.prisma) {
    if (ids.length === 0) return Promise.resolve([]);
    return db.cmsMedia.findMany({
      where: { id: { in: [...ids] } },
      include: { poster: { select: { key: true } } },
    });
  }

  async oldSlug(kind: ContentKind, locale: string, slug: string, db: Db = this.prisma) {
    return db.cmsOldSlug.findUnique({
      where: { kind_locale_slug: { kind, locale, slug } },
      select: { pageId: true, postId: true },
    });
  }

  async keepOldSlug(
    kind: ContentKind,
    locale: string,
    slug: string,
    entryId: string,
    db: Db = this.prisma,
  ) {
    const owner =
      kind === 'page' ? { pageId: entryId, postId: null } : { postId: entryId, pageId: null };
    await upserting(() =>
      db.cmsOldSlug.upsert({
        where: { kind_locale_slug: { kind, locale, slug } },
        create: { kind, locale, slug, ...owner },
        update: owner,
      }),
    );
  }

  async releaseOldSlug(kind: ContentKind, locale: string, slug: string, db: Db = this.prisma) {
    await db.cmsOldSlug.deleteMany({ where: { kind, locale, slug } });
  }

  async addRevision(r: NewRevision, db: Db = this.prisma) {
    await db.cmsRevision.create({ data: r });
  }

  async pruneRevisions(kind: ContentKind, entryId: string, keep: number, db: Db = this.prisma) {
    const old = await db.cmsRevision.findMany({
      where: { kind, entryId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: keep,
      select: { id: true },
    });
    if (old.length > 0)
      await db.cmsRevision.deleteMany({ where: { id: { in: old.map((r) => r.id) } } });
  }

  async revisions(kind: ContentKind, entryId: string, q: { skip: number; take: number }) {
    const where = { kind, entryId };
    const [rows, total] = await Promise.all([
      this.prisma.cmsRevision.findMany({
        where,
        select: revisionSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.cmsRevision.count({ where }),
    ]);
    return { rows, total };
  }

  revision(kind: ContentKind, entryId: string, id: string) {
    return this.prisma.cmsRevision.findFirst({
      where: { id, kind, entryId },
      select: revisionSelect,
    });
  }

  async deleteRevisions(kind: ContentKind, entryId: string, db: Db = this.prisma) {
    await db.cmsRevision.deleteMany({ where: { kind, entryId } });
  }
}
