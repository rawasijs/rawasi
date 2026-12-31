import { HttpStatus, Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { Block } from '@rawasi/cms';
import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import { paginated, truncateText, type Locale } from '@rawasi/shared';
import { IndexNow } from '../seo/indexnow/indexnow';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { uniqueViolationFields } from '../../../database/prisma-errors';
import { PrismaService } from '../../../database/prisma.service';
import {
  asJson,
  blocksOf,
  checkBlocks,
  derivedOf,
  editConflict,
  folderOf,
  sitePath,
  slugTaken,
  translationInvalid,
} from '../common/content';
import type { PageFrame } from '../common/cms.constants';
import type { PublishDto } from '../common/content.dto';
import { CmsEntries, type EntrySnapshot } from '../common/entries';
import { MediaUrls } from '../common/media-urls';
import { TRASH, type ITrash } from '../../trash/interfaces/trash.interface';
import type {
  CmsPageDto,
  CmsPageFilterDto,
  CmsEntryLookupQueryDto,
  CmsPageSummaryDto,
  CreateCmsPageDto,
  UpdateCmsPageDto,
} from './dto/page.dto';
import {
  CMS_PAGES_REPOSITORY,
  type ICmsPagesRepository,
  type PageData,
  type PageRow,
} from './interfaces/pages.repository.interface';
import type { ICmsPagesService } from './interfaces/pages.service.interface';
import {
  CMS_SETTINGS_REPOSITORY,
  type ICmsSettingsRepository,
} from '../settings/interfaces/settings.repository.interface';

/**
 * The site's pages: written as drafts, published now or at a time ahead (with `publish`, its own
 * permission), each save kept as a revision, an address that changes still leading to the page.
 */
@Injectable()
export class CmsPagesService implements ICmsPagesService, OnModuleInit {
  constructor(
    @Inject(CMS_PAGES_REPOSITORY) private readonly pages: ICmsPagesRepository,
    @Inject(CMS_SETTINGS_REPOSITORY) private readonly settings: ICmsSettingsRepository,
    private readonly entries: CmsEntries,
    private readonly urls: MediaUrls,
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
    private readonly indexNow: IndexNow,
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}

  async list(q: ListQuery<CmsPageFilterDto>) {
    const { rows, total } = await this.pages.findPage({
      search: q.search,
      locale: q.locale,
      state: q.state,
      // rawasi:feature marketing
      campaign: q.campaign,
      // rawasi:end marketing
      now: this.now(),
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<CmsPageSummaryDto>(
      rows.map((r) => this.summary(r)),
      total,
      q.page,
      q.limit,
    );
  }

  async lookup(q: ListQuery<CmsEntryLookupQueryDto>) {
    const { rows, total } = await this.pages.lookup({
      search: q.search,
      locale: q.locale,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ids: q.includeIds ?? [],
    });
    return paginated(
      rows.map((r) => ({
        id: r.id,
        title: r.title,
        locale: r.locale,
        slug: r.slug,
        path: sitePath('page', r.locale, r.slug, r.folder),
      })),
      total,
      q.page,
      q.limit,
    );
  }

  async get(id: string): Promise<CmsPageDto> {
    return this.dto(await this.row(id));
  }

  async create(dto: CreateCmsPageDto, userId: string): Promise<CmsPageDto> {
    const locale = dto.locale ?? 'ar';
    const blocks = checkBlocks(dto.blocks ?? []);
    await this.entries.checkRefs(blocks, dto.coverId);
    await this.entries.checkTranslation(this.pages, dto.translationOfId, locale);
    const slug = await this.entries.slug(this.pages, 'page', locale, dto.slug, dto.title);
    const summary = dto.summary ?? null;
    const { excerpt, searchText, links, uses } = derivedOf(dto.title, summary, blocks);
    const data: PageData = {
      locale,
      slug,
      folder: folderOf(dto.folder),
      title: dto.title,
      summary,
      blocks: asJson(blocks),
      mediaIds: this.entries.mediaIdsOf(blocks, dto.coverId),
      links,
      uses,
      frame: dto.frame ?? 'site',
      excerpt,
      searchText,
      seoTitle: dto.seoTitle ?? null,
      seoDescription: dto.seoDescription ?? null,
      noindex: dto.noindex ?? false,
      coverId: dto.coverId ?? null,
      translationOfId: dto.translationOfId ?? null,
      updatedById: userId,
    };
    const { id } = await this.write(() =>
      this.prisma.$transaction(async (tx) => {
        const created = await this.pages.create(data, tx);
        await this.entries.claimSlug('page', locale, slug, tx);
        return created;
      }),
    );
    return this.get(id);
  }

  async update(id: string, dto: UpdateCmsPageDto, userId: string): Promise<CmsPageDto> {
    const page = await this.row(id);
    if (dto.version !== page.version) throw editConflict(page.version);
    const title = dto.title ?? page.title;
    const blocks = dto.blocks !== undefined ? checkBlocks(dto.blocks) : blocksOf(page.blocks);
    const coverId = dto.coverId !== undefined ? dto.coverId : page.coverId;
    if (dto.blocks !== undefined || dto.coverId !== undefined)
      await this.entries.checkRefs(blocks, coverId);
    if (dto.translationOfId !== undefined && dto.translationOfId !== page.translationOfId)
      await this.entries.checkTranslation(this.pages, dto.translationOfId, page.locale, {
        id,
        hasTranslations: page.translations.length > 0,
      });
    const slug =
      dto.slug !== undefined && dto.slug !== page.slug
        ? await this.entries.slug(this.pages, 'page', page.locale, dto.slug, title, id)
        : page.slug;
    const summary = dto.summary !== undefined ? dto.summary : page.summary;
    const { excerpt, searchText, links, uses } = derivedOf(title, summary, blocks);
    const data = {
      title,
      slug,
      folder: dto.folder !== undefined ? folderOf(dto.folder) : page.folder,
      summary,
      blocks: asJson(blocks),
      mediaIds: this.entries.mediaIdsOf(blocks, coverId),
      links,
      uses,
      frame: dto.frame ?? page.frame,
      excerpt,
      searchText,
      seoTitle: dto.seoTitle !== undefined ? dto.seoTitle : page.seoTitle,
      seoDescription: dto.seoDescription !== undefined ? dto.seoDescription : page.seoDescription,
      noindex: dto.noindex ?? page.noindex,
      coverId,
      translationOfId:
        dto.translationOfId !== undefined ? dto.translationOfId : page.translationOfId,
      updatedById: userId,
      version: page.version + 1,
    };
    await this.write(() =>
      this.prisma.$transaction(async (tx) => {
        if (!(await this.pages.updateIfVersion(id, page.version, data, tx)))
          throw editConflict(page.version + 1);
        await this.entries.remember('page', page, this.snapshotOf(page), tx);
        await this.entries.moveSlug('page', page, slug, tx);
      }),
    );
    const after = await this.get(id);
    await this.indexNow.changed('page', page, after);
    return after;
  }

  async duplicate(id: string, userId: string): Promise<CmsPageDto> {
    const page = await this.row(id);
    const copy = page.locale === 'ar' ? 'نسخة' : 'copy';
    return this.create(
      {
        locale: page.locale as Locale,
        title: `${truncateText(page.title, 180)} (${copy})`,
        summary: page.summary,
        blocks: blocksOf(page.blocks),
        seoTitle: page.seoTitle,
        seoDescription: page.seoDescription,
        noindex: page.noindex,
        coverId: page.coverId,
        frame: page.frame as PageFrame,
        folder: page.folder,
      },
      userId,
    );
  }

  async makeHome(id: string): Promise<CmsPageDto> {
    const page = await this.row(id);
    // The Arabic page is set: the English home shows its translation.
    const home = page.locale === 'ar' ? page.id : page.translationOfId;
    if (!home)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CMS_HOME_NOT_ARABIC,
        'The home page is an Arabic page: translate one, or link this to its Arabic page',
      );
    await this.settings.saveHome(home);
    return this.get(id);
  }

  async publish(id: string, dto: PublishDto): Promise<CmsPageDto> {
    const page = await this.row(id);
    await this.pages.setStatus(id, {
      status: 'published',
      publishedAt: this.entries.publishedAt(dto.publishedAt, page.publishedAt),
    });
    const after = await this.get(id);
    await this.indexNow.changed('page', page, after);
    return after;
  }

  async unpublish(id: string): Promise<CmsPageDto> {
    const page = await this.row(id);
    await this.pages.setStatus(id, { status: 'draft', publishedAt: page.publishedAt });
    const after = await this.get(id);
    await this.indexNow.changed('page', page, after);
    return after;
  }

  async archive(id: string): Promise<CmsPageDto> {
    const page = await this.row(id);
    await this.pages.setStatus(id, { status: 'archived', publishedAt: page.publishedAt });
    const after = await this.get(id);
    await this.indexNow.changed('page', page, after);
    return after;
  }

  onModuleInit(): void {
    this.trash.hooks('cms-pages', {
      restored: async (id) => this.indexNow.changed('page', null, await this.row(id)),
    });
  }

  async remove(id: string): Promise<void> {
    const gone = await this.row(id);
    await this.trash.remove(
      {
        ...{ type: 'cms-pages', model: 'CmsPage', id, title: gone.title },
        // Its history: a revision names its page without a relation.
        also: [{ model: 'CmsRevision', where: { kind: 'page', entryId: id } }],
      },
      async (tx) => {
        await this.entries.forget('page', id, tx);
        await this.pages.delete(id, tx);
      },
    );
    await this.indexNow.changed('page', gone, null);
  }

  async revisions(id: string, q: ListQuery<PaginationQueryDto>) {
    await this.row(id);
    return this.entries.history('page', id, q);
  }

  async restore(id: string, revisionId: string, version: number, userId: string) {
    const page = await this.row(id);
    if (version !== page.version) throw editConflict(page.version);
    const s = await this.entries.snapshot('page', id, revisionId);
    const { excerpt, searchText, links, uses } = derivedOf(s.title, s.summary, s.blocks);
    await this.prisma.$transaction(async (tx) => {
      const saved = await this.pages.updateIfVersion(
        id,
        page.version,
        {
          title: s.title,
          summary: s.summary,
          blocks: asJson(s.blocks),
          mediaIds: this.entries.mediaIdsOf(s.blocks, s.coverId),
          links,
          uses,
          frame: s.frame ?? 'site',
          excerpt,
          searchText,
          seoTitle: s.seoTitle,
          seoDescription: s.seoDescription,
          noindex: s.noindex ?? false,
          coverId: s.coverId,
          updatedById: userId,
          version: page.version + 1,
        },
        tx,
      );
      if (!saved) throw editConflict(page.version + 1);
      await this.entries.remember('page', page, this.snapshotOf(page), tx);
    });
    const after = await this.get(id);
    await this.indexNow.changed('page', page, after);
    return after;
  }

  async preview(id: string) {
    await this.row(id);
    return this.entries.preview('page', id);
  }

  private async row(id: string): Promise<PageRow> {
    const page = await this.pages.findById(id);
    if (!page) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Page not found');
    return page;
  }

  private snapshotOf(page: PageRow): EntrySnapshot {
    return {
      title: page.title,
      slug: page.slug,
      summary: page.summary,
      blocks: blocksOf(page.blocks),
      seoTitle: page.seoTitle,
      seoDescription: page.seoDescription,
      noindex: page.noindex,
      coverId: page.coverId,
      frame: page.frame as PageFrame,
    };
  }

  private summary(page: PageRow): CmsPageSummaryDto {
    const path = sitePath('page', page.locale, page.slug, page.folder);
    return {
      id: page.id,
      locale: page.locale,
      slug: page.slug,
      folder: page.folder,
      path,
      title: page.title,
      status: page.status,
      state: this.entries.state(page),
      publishedAt: page.publishedAt,
      translationOfId: page.translationOfId,
      translatedTo: page.translations.map((t) => t.locale),
      url: this.entries.url(path),
      isHome: page.homeOf.length > 0 || !!page.translationOf?.homeOf.length,
      updatedBy: page.updatedBy,
      updatedAt: page.updatedAt,
    };
  }

  private async dto(page: PageRow): Promise<CmsPageDto> {
    const blocks: Block[] = blocksOf(page.blocks);
    const [media, links] = await Promise.all([
      this.entries.mediaFor(blocks),
      this.entries.linksFor(blocks),
    ]);
    const { translationOf } = page;
    return {
      ...this.summary(page),
      summary: page.summary,
      blocks,
      media,
      links,
      frame: page.frame as PageFrame,
      seoTitle: page.seoTitle,
      seoDescription: page.seoDescription,
      noindex: page.noindex,
      cover: this.urls.refOrNull(page.cover),
      translationOf: translationOf && {
        id: translationOf.id,
        locale: translationOf.locale,
        slug: translationOf.slug,
        title: translationOf.title,
        status: translationOf.status,
      },
      translations: page.translations,
      version: page.version,
      createdAt: page.createdAt,
    };
  }

  /** Two saves racing past the checks: the unique indexes answer. */
  private async write<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      const fields = uniqueViolationFields(e);
      if (fields.includes('slug')) throw slugTaken();
      if (fields.includes('translation_of_id') || fields.includes('translationOfId'))
        throw translationInvalid('taken');
      throw e;
    }
  }
}
