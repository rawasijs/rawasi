import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma';
import { byName, upserting } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { useOf, type ContentKind } from './content';
import type { MediaRow } from './media-urls';
import { SHARED_LIST } from './shared-blocks';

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
  /** Those of a list's records that are there, of these ids (`LISTS`). */
  listed(from: string, ids: readonly string[], db?: Db): Promise<string[]>;
  /** What names a record of a list: pages, posts, shared sections. The first 20. */
  usedIn(from: string, id: string, db?: Db): Promise<UsedInRow[]>;
}

/** How many places that show a record are named. */
const USES_SHOWN = 20;

/** An entry that shows a record, as people are told of it. */
export interface UsedInRow {
  kind: ContentKind | 'shared';
  id: string;
  title: string;
  locale: string;
}

/**
 * The lists a section's `pick` field chooses from, by the name in its `from`: how to know that a
 * record is there. A list of the project's own is a line here, and one in the web app's `PICKS`.
 */
const LISTS: Record<string, (db: Db, ids: string[]) => Promise<{ id: string }[]>> = {
  [SHARED_LIST]: (db, ids) =>
    db.cmsSharedSection.findMany({ where: { id: { in: ids } }, select: { id: true } }),
  forms: (db, ids) => db.cmsForm.findMany({ where: { id: { in: ids } }, select: { id: true } }),
};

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

  async listed(from: string, ids: readonly string[], db: Db = this.prisma) {
    const list = Object.hasOwn(LISTS, from) ? LISTS[from] : undefined;
    return list && ids.length > 0 ? (await list(db, [...ids])).map((r) => r.id) : [];
  }

  async usedIn(from: string, id: string, db: Db = this.prisma) {
    const naming = { where: { uses: { array_contains: [useOf(from, id)] } }, take: USES_SHOWN };
    const query = {
      ...naming,
      select: { id: true, title: true, locale: true },
      orderBy: [{ updatedAt: 'desc' as const }, { id: 'desc' as const }],
    };
    const [pages, posts, shared] = await Promise.all([
      db.cmsPage.findMany(query),
      db.cmsPost.findMany(query),
      db.cmsSharedSection.findMany({
        ...naming,
        select: { id: true, name: true, locale: true },
        orderBy: [...byName(), { id: 'asc' }],
      }),
    ]);
    return [
      ...pages.map((p) => ({ kind: 'page' as const, ...p })),
      ...posts.map((p) => ({ kind: 'post' as const, ...p })),
      ...shared.map(({ name, ...s }) => ({ kind: 'shared' as const, title: name, ...s })),
    ].slice(0, USES_SHOWN);
  }
}
