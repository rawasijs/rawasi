import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  mediaFieldsOf,
  mediaIdsOf,
  nextFreeSlug,
  picksOf,
  publishState,
  type Block,
  type Publishable,
} from '@rawasi/cms';
import { paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { ENV, type Env } from '../../../config/env';
import type { Db } from '../../../database/prisma.service';
import { isFilm, isImage, REVISIONS_KEPT, type PageFrame } from './cms.constants';
import {
  hrefsOf,
  missing,
  sitePath,
  slugOf,
  slugTaken,
  translationInvalid,
  withoutPicks,
  type ContentKind,
} from './content';
import type { MediaRefDto, PreviewLinkDto, RevisionDto } from './content.dto';
import { SECTIONS } from './sections';
import { SHARED_LIST, sharedIdOf } from './shared-blocks';
import type { LinkTargetDto } from '../links/dto/link.dto';
import {
  CMS_LINKS_SERVICE,
  type ICmsLinksService,
} from '../links/interfaces/links.service.interface';
import { CMS_CONTENT_REPOSITORY, type ICmsContentRepository } from './content.repository';
import { MediaUrls } from './media-urls';
import { PreviewTokens } from './preview-tokens';

/** What `CmsEntries` asks of the pages' or the posts' repository. */
export interface EntryStore {
  takenSlugs(locale: string, base: string, exceptId?: string, db?: Db): Promise<string[]>;
  translationOf(originalId: string, locale: string, exceptId?: string, db?: Db): Promise<boolean>;
  findById(id: string): Promise<{ locale: string; translationOfId: string | null } | null>;
}

/** An entry as a revision keeps it: the fields a restore puts back. */
export interface EntrySnapshot {
  title: string;
  slug: string;
  summary: string | null;
  blocks: Block[];
  seoTitle: string | null;
  seoDescription: string | null;
  /** Missing in a revision kept before it was a choice. */
  noindex?: boolean;
  coverId: string | null;
  /** A page's; missing in a revision kept before it was a choice. */
  frame?: PageFrame;
  /** A post's. */
  categoryId?: string | null;
  tags?: string[];
  featured?: boolean;
}

/**
 * The rules pages and posts share: their slugs, their translations, the images they show, their
 * addresses on the site, their old addresses, their history and their previews.
 */
@Injectable()
export class CmsEntries {
  constructor(
    @Inject(CMS_CONTENT_REPOSITORY) private readonly content: ICmsContentRepository,
    private readonly urls: MediaUrls,
    private readonly previews: PreviewTokens,
    @Inject(CMS_LINKS_SERVICE) private readonly links: ICmsLinksService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  /** The state people read: draft, scheduled, published or archived. */
  state(entry: Publishable): string {
    return publishState(entry, this.now());
  }

  /** The entry's address on the public site. */
  url(kind: ContentKind, locale: string, slug: string): string {
    return `${this.env.SITE_URL.replace(/\/+$/, '')}${sitePath(kind, locale, slug)}`;
  }

  /**
   * The slug to store: the one given (refused when another entry in the language has it), or one
   * made from the title, numbered when taken (`news-2`).
   */
  async slug(
    store: EntryStore,
    kind: ContentKind,
    locale: string,
    given: string | undefined,
    title: string,
    exceptId?: string,
  ): Promise<string> {
    const base = slugOf(given, title, kind);
    const taken = await store.takenSlugs(locale, base, exceptId);
    if (given === undefined) return nextFreeSlug(base, taken);
    if (taken.includes(base)) throw slugTaken();
    return base;
  }

  /**
   * The entry this one translates: an original (not a translation itself) in another language,
   * not translated into this language yet. An entry with translations of its own is an original.
   */
  async checkTranslation(
    store: EntryStore,
    translationOfId: string | null | undefined,
    locale: string,
    self?: { id: string; hasTranslations: boolean },
  ): Promise<void> {
    if (!translationOfId) return;
    if (translationOfId === self?.id) throw translationInvalid('self');
    if (self?.hasTranslations) throw translationInvalid('has-translations');
    const original = await store.findById(translationOfId);
    if (!original) throw missing('translationOfId', 'Entry');
    if (original.translationOfId) throw translationInvalid('translation');
    if (original.locale === locale) throw translationInvalid('same-locale');
    if (await store.translationOf(translationOfId, locale, self?.id))
      throw translationInvalid('taken');
  }

  /** What a body names is there: its files (and the cover), each what its place takes; its records. */
  async checkRefs(blocks: readonly Block[], coverId: string | null | undefined): Promise<void> {
    await this.checkMedia(blocks, coverId);
    const isGone = await this.gone(blocks);
    const wrong = picksOf(blocks, SECTIONS).filter((p) => isGone(p.from, p.id));
    if (wrong.length > 0)
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        wrong.map(({ path }) => ({
          code: ERROR_CODES.CMS_BLOCK_INVALID,
          field: `blocks.${path}`,
          message: 'It is no longer in the list',
          meta: { reason: 'BLOCK_PICK_INVALID' },
        })),
      );
  }

  /** Which of the records a body names are not there. */
  private async gone(blocks: readonly Block[]): Promise<(from: string, id: unknown) => boolean> {
    const lists = new Map<string, Set<string>>();
    for (const { from, id } of picksOf(blocks, SECTIONS))
      lists.set(from, (lists.get(from) ?? new Set()).add(id));
    for (const [from, ids] of lists)
      lists.set(from, new Set(await this.content.listed(from, [...ids])));
    return (from, id) => typeof id === 'string' && id !== '' && !lists.get(from)?.has(id);
  }

  /** Every file the body and the cover name exists, and is what its place takes (never a PDF). */
  private async checkMedia(
    blocks: readonly Block[],
    coverId: string | null | undefined,
  ): Promise<void> {
    const ids = [...new Set([...mediaIdsOf(blocks), ...(coverId ? [coverId] : [])])];
    const found = new Map((await this.content.media(ids)).map((m) => [m.id, m]));
    if (coverId) {
      const cover = found.get(coverId);
      if (!cover) throw missing('coverId', 'Image');
      if (!isImage(cover.mime))
        throw AppError.of(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.FILE_TYPE_NOT_ALLOWED,
          'Choose an image',
          { field: 'coverId' },
        );
    }
    const fits = (id: string, accept: 'image' | 'film' | 'any') => {
      const mime = found.get(id)?.mime ?? '';
      return (accept !== 'film' && isImage(mime)) || (accept !== 'image' && isFilm(mime));
    };
    const wrong = blocks.flatMap((b, i) => {
      if (b.type === 'image') return fits(b.mediaId, 'image') ? [] : [`${i}.mediaId`];
      if (b.type !== 'section') return [];
      const fields = SECTIONS[b.section]?.fields ?? [];
      return [...mediaFieldsOf(b.data, fields), ...mediaFieldsOf(b.phone ?? {}, fields, 'phone')]
        .filter((m) => !fits(m.id, m.accept))
        .map((m) => `${i}.${m.path}`);
    });
    if (wrong.length > 0)
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        wrong.map((path) => ({
          code: ERROR_CODES.CMS_BLOCK_INVALID,
          field: `blocks.${path}`,
          message: 'Choose a file from the media library',
          meta: { reason: 'BLOCK_MEDIA_INVALID' },
        })),
      );
  }

  /** Every image an entry shows, the cover first: what is kept so none of them is deleted. */
  mediaIdsOf(blocks: readonly Block[], coverId: string | null | undefined): string[] {
    return [...new Set([...(coverId ? [coverId] : []), ...mediaIdsOf(blocks)])];
  }

  /** The library's images a body shows, as references (one query). */
  async mediaFor(blocks: readonly Block[]): Promise<MediaRefDto[]> {
    const rows = await this.content.media(mediaIdsOf(blocks));
    return rows.map((m) => this.urls.ref(m));
  }

  /** The pages of the site a body leads to, by their titles, and whether visitors find them. */
  linksFor(blocks: readonly Block[]): Promise<LinkTargetDto[]> {
    return this.links.targetsOf(hrefsOf(blocks));
  }

  /**
   * An address an entry had and had published: it leads to the entry from now on. The new slug,
   * if it led elsewhere, is this entry's own now.
   */
  async moveSlug(
    kind: ContentKind,
    entry: { id: string; locale: string; slug: string; publishedAt: Date | null },
    slug: string,
    db: Db,
  ): Promise<void> {
    if (slug === entry.slug) return;
    await this.content.releaseOldSlug(kind, entry.locale, slug, db);
    if (entry.publishedAt)
      await this.content.keepOldSlug(kind, entry.locale, entry.slug, entry.id, db);
  }

  /** A new entry's slug is its own: an old address it matches no longer leads elsewhere. */
  claimSlug(kind: ContentKind, locale: string, slug: string, db: Db): Promise<void> {
    return this.content.releaseOldSlug(kind, locale, slug, db);
  }

  /** Keeps the entry as it was before a save (the newest REVISIONS_KEPT stay). */
  async remember(
    kind: ContentKind,
    entry: { id: string; version: number; updatedById: string | null; updatedAt: Date },
    snapshot: EntrySnapshot,
    db: Db,
  ): Promise<void> {
    await this.content.addRevision(
      {
        kind,
        entryId: entry.id,
        version: entry.version,
        snapshot: snapshot as unknown as Parameters<
          ICmsContentRepository['addRevision']
        >[0]['snapshot'],
        authorId: entry.updatedById,
        createdAt: entry.updatedAt,
      },
      db,
    );
    await this.content.pruneRevisions(kind, entry.id, REVISIONS_KEPT, db);
  }

  async history(kind: ContentKind, entryId: string, q: { page: number; limit: number }) {
    const { rows, total } = await this.content.revisions(kind, entryId, {
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<RevisionDto>(
      rows.map((r) => ({
        id: r.id,
        version: r.version,
        title: (r.snapshot as unknown as EntrySnapshot | null)?.title ?? '',
        author: r.author,
        createdAt: r.createdAt,
      })),
      total,
      q.page,
      q.limit,
    );
  }

  /** A revision's snapshot, without the images and the records that are gone. */
  async snapshot(kind: ContentKind, entryId: string, revisionId: string): Promise<EntrySnapshot> {
    const r = await this.content.revision(kind, entryId, revisionId);
    if (!r) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Revision not found');
    const s = r.snapshot as unknown as EntrySnapshot;
    const blocks = Array.isArray(s.blocks) ? s.blocks : [];
    const ids = this.mediaIdsOf(blocks, s.coverId);
    const there = new Set((await this.content.media(ids)).map((m) => m.id));
    const isGone = await this.gone(blocks);
    return {
      ...s,
      blocks: blocks
        .filter((b) => b.type !== 'image' || there.has(b.mediaId))
        .filter((b) => !isGone(SHARED_LIST, sharedIdOf(b)))
        .map((b) =>
          b.type === 'section'
            ? { ...b, data: withoutPicks(b.data, SECTIONS[b.section]?.fields ?? [], isGone) }
            : b,
        ),
      coverId: s.coverId && there.has(s.coverId) ? s.coverId : null,
    };
  }

  forget(kind: ContentKind, entryId: string, db: Db): Promise<void> {
    return this.content.deleteRevisions(kind, entryId, db);
  }

  /** A link that shows the entry on the site, drafts too, for an hour. */
  async preview(kind: ContentKind, id: string): Promise<PreviewLinkDto> {
    const { token, expiresAt } = await this.previews.sign(kind, id);
    const base = this.env.SITE_URL.replace(/\/+$/, '');
    return { url: `${base}/preview?token=${encodeURIComponent(token)}`, expiresAt };
  }

  /** When an entry goes public: the time given, else the date it had, else now. */
  publishedAt(given: string | undefined, had: Date | null): Date {
    return given ? new Date(given) : (had ?? this.now());
  }
}
