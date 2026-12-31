import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import { IndexNow } from '../seo/indexnow/indexnow';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { textList } from '../../../database/engine';
import { uniqueViolationFields } from '../../../database/prisma-errors';
import { PrismaService } from '../../../database/prisma.service';
import {
  asJson,
  blocksOf,
  checkBlocks,
  cleanTags,
  derivedOf,
  editConflict,
  missing,
  sitePath,
  slugTaken,
  translationInvalid,
} from '../common/content';
import type { PublishDto } from '../common/content.dto';
import type { CmsEntryLookupQueryDto } from '../pages/dto/page.dto';
import { CmsEntries, type EntrySnapshot } from '../common/entries';
import { MediaUrls } from '../common/media-urls';
import { TRASH, type ITrash } from '../../trash/interfaces/trash.interface';
import type {
  CmsPostDto,
  CmsPostFilterDto,
  CmsPostSummaryDto,
  CreateCmsPostDto,
  UpdateCmsPostDto,
} from './dto/post.dto';
import {
  CMS_POSTS_REPOSITORY,
  type ICmsPostsRepository,
  type PostData,
  type PostRow,
} from './interfaces/posts.repository.interface';
import type { ICmsPostsService } from './interfaces/posts.service.interface';

/**
 * Posts (articles, news): pages with a date, a category in their language, tags, an author and a
 * flag for the home page. Published like pages, with `publish` as its own permission.
 */
@Injectable()
export class CmsPostsService implements ICmsPostsService, OnModuleInit {
  constructor(
    @Inject(CMS_POSTS_REPOSITORY) private readonly posts: ICmsPostsRepository,
    private readonly entries: CmsEntries,
    private readonly urls: MediaUrls,
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
    private readonly indexNow: IndexNow,
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}

  async list(q: ListQuery<CmsPostFilterDto>) {
    const { rows, total } = await this.posts.findPage({
      search: q.search,
      locale: q.locale,
      state: q.state,
      categoryId: q.categoryId,
      tag: q.tag,
      featured: q.featured,
      now: this.now(),
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<CmsPostSummaryDto>(
      rows.map((r) => this.summary(r)),
      total,
      q.page,
      q.limit,
    );
  }

  async lookup(q: ListQuery<CmsEntryLookupQueryDto>) {
    const { rows, total } = await this.posts.lookup({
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
        path: sitePath('post', r.locale, r.slug),
      })),
      total,
      q.page,
      q.limit,
    );
  }

  async get(id: string): Promise<CmsPostDto> {
    return this.dto(await this.row(id));
  }

  async create(dto: CreateCmsPostDto, userId: string | null, id?: string): Promise<CmsPostDto> {
    const locale = dto.locale ?? 'ar';
    const blocks = checkBlocks(dto.blocks ?? []);
    await this.entries.checkRefs(blocks, dto.coverId);
    await this.checkCategory(dto.categoryId, locale);
    await this.entries.checkTranslation(this.posts, dto.translationOfId, locale);
    const slug = await this.entries.slug(this.posts, 'post', locale, dto.slug, dto.title);
    const summary = dto.summary ?? null;
    const tags = cleanTags(dto.tags);
    const data: PostData = {
      locale,
      slug,
      title: dto.title,
      summary,
      blocks: asJson(blocks),
      mediaIds: this.entries.mediaIdsOf(blocks, dto.coverId),
      ...derivedOf(dto.title, summary, blocks, tags),
      seoTitle: dto.seoTitle ?? null,
      seoDescription: dto.seoDescription ?? null,
      noindex: dto.noindex ?? false,
      coverId: dto.coverId ?? null,
      categoryId: dto.categoryId ?? null,
      tags,
      featured: dto.featured ?? false,
      authorId: userId,
      translationOfId: dto.translationOfId ?? null,
      updatedById: userId,
    };
    const made = await this.write(() =>
      this.prisma.$transaction(async (tx) => {
        const created = await this.posts.create(id ? { ...data, id } : data, tx);
        await this.entries.claimSlug('post', locale, slug, tx);
        return created;
      }),
    );
    return this.get(made.id);
  }

  async update(id: string, dto: UpdateCmsPostDto, userId: string | null): Promise<CmsPostDto> {
    const post = await this.row(id);
    if (dto.version !== post.version) throw editConflict(post.version);
    const title = dto.title ?? post.title;
    const blocks = dto.blocks !== undefined ? checkBlocks(dto.blocks) : blocksOf(post.blocks);
    const coverId = dto.coverId !== undefined ? dto.coverId : post.coverId;
    if (dto.blocks !== undefined || dto.coverId !== undefined)
      await this.entries.checkRefs(blocks, coverId);
    if (dto.categoryId !== undefined && dto.categoryId !== post.categoryId)
      await this.checkCategory(dto.categoryId, post.locale);
    if (dto.translationOfId !== undefined && dto.translationOfId !== post.translationOfId)
      await this.entries.checkTranslation(this.posts, dto.translationOfId, post.locale, {
        id,
        hasTranslations: post.translations.length > 0,
      });
    const slug =
      dto.slug !== undefined && dto.slug !== post.slug
        ? await this.entries.slug(this.posts, 'post', post.locale, dto.slug, title, id)
        : post.slug;
    const summary = dto.summary !== undefined ? dto.summary : post.summary;
    const tags = dto.tags !== undefined ? cleanTags(dto.tags) : textList(post.tags);
    const data = {
      title,
      slug,
      summary,
      blocks: asJson(blocks),
      mediaIds: this.entries.mediaIdsOf(blocks, coverId),
      ...derivedOf(title, summary, blocks, tags),
      seoTitle: dto.seoTitle !== undefined ? dto.seoTitle : post.seoTitle,
      seoDescription: dto.seoDescription !== undefined ? dto.seoDescription : post.seoDescription,
      noindex: dto.noindex ?? post.noindex,
      coverId,
      categoryId: dto.categoryId !== undefined ? dto.categoryId : post.categoryId,
      tags,
      featured: dto.featured ?? post.featured,
      translationOfId:
        dto.translationOfId !== undefined ? dto.translationOfId : post.translationOfId,
      updatedById: userId,
      version: post.version + 1,
    };
    await this.write(() =>
      this.prisma.$transaction(async (tx) => {
        if (!(await this.posts.updateIfVersion(id, post.version, data, tx)))
          throw editConflict(post.version + 1);
        await this.entries.remember('post', post, this.snapshotOf(post), tx);
        await this.entries.moveSlug('post', post, slug, tx);
      }),
    );
    const after = await this.get(id);
    await this.indexNow.changed('post', post, after);
    return after;
  }

  async publish(id: string, dto: PublishDto): Promise<CmsPostDto> {
    const post = await this.row(id);
    await this.posts.setStatus(id, {
      status: 'published',
      publishedAt: this.entries.publishedAt(dto.publishedAt, post.publishedAt),
    });
    const after = await this.get(id);
    await this.indexNow.changed('post', post, after);
    return after;
  }

  async unpublish(id: string): Promise<CmsPostDto> {
    const post = await this.row(id);
    await this.posts.setStatus(id, { status: 'draft', publishedAt: post.publishedAt });
    const after = await this.get(id);
    await this.indexNow.changed('post', post, after);
    return after;
  }

  async archive(id: string): Promise<CmsPostDto> {
    const post = await this.row(id);
    await this.posts.setStatus(id, { status: 'archived', publishedAt: post.publishedAt });
    const after = await this.get(id);
    await this.indexNow.changed('post', post, after);
    return after;
  }

  onModuleInit(): void {
    this.trash.hooks('cms-posts', {
      restored: async (id) => this.indexNow.changed('post', null, await this.row(id)),
    });
  }

  async remove(id: string): Promise<void> {
    const gone = await this.row(id);
    await this.trash.remove(
      {
        ...{ type: 'cms-posts', model: 'CmsPost', id, title: gone.title },
        // Its history: a revision names its post without a relation.
        also: [{ model: 'CmsRevision', where: { kind: 'post', entryId: id } }],
      },
      async (tx) => {
        await this.entries.forget('post', id, tx);
        await this.posts.delete(id, tx);
      },
    );
    await this.indexNow.changed('post', gone, null);
  }

  async revisions(id: string, q: ListQuery<PaginationQueryDto>) {
    await this.row(id);
    return this.entries.history('post', id, q);
  }

  async restore(id: string, revisionId: string, version: number, userId: string) {
    const post = await this.row(id);
    if (version !== post.version) throw editConflict(post.version);
    const s = await this.entries.snapshot('post', id, revisionId);
    const categoryId =
      s.categoryId && (await this.posts.categoryLocale(s.categoryId)) === post.locale
        ? s.categoryId
        : null;
    const tags = s.tags ?? [];
    await this.prisma.$transaction(async (tx) => {
      const saved = await this.posts.updateIfVersion(
        id,
        post.version,
        {
          title: s.title,
          summary: s.summary,
          blocks: asJson(s.blocks),
          mediaIds: this.entries.mediaIdsOf(s.blocks, s.coverId),
          ...derivedOf(s.title, s.summary, s.blocks, tags),
          seoTitle: s.seoTitle,
          seoDescription: s.seoDescription,
          noindex: s.noindex ?? false,
          coverId: s.coverId,
          categoryId,
          tags,
          featured: s.featured ?? false,
          updatedById: userId,
          version: post.version + 1,
        },
        tx,
      );
      if (!saved) throw editConflict(post.version + 1);
      await this.entries.remember('post', post, this.snapshotOf(post), tx);
    });
    const after = await this.get(id);
    await this.indexNow.changed('post', post, after);
    return after;
  }

  async preview(id: string) {
    await this.row(id);
    return this.entries.preview('post', id);
  }

  /** A post's category is in the post's language. */
  private async checkCategory(categoryId: string | null | undefined, locale: string) {
    if (!categoryId) return;
    if ((await this.posts.categoryLocale(categoryId)) !== locale)
      throw missing('categoryId', 'Category in this language');
  }

  private async row(id: string): Promise<PostRow> {
    const post = await this.posts.findById(id);
    if (!post) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Post not found');
    return post;
  }

  private snapshotOf(post: PostRow): EntrySnapshot {
    return {
      title: post.title,
      slug: post.slug,
      summary: post.summary,
      blocks: blocksOf(post.blocks),
      seoTitle: post.seoTitle,
      seoDescription: post.seoDescription,
      noindex: post.noindex,
      coverId: post.coverId,
      categoryId: post.categoryId,
      tags: textList(post.tags),
      featured: post.featured,
    };
  }

  private summary(post: PostRow): CmsPostSummaryDto {
    const path = sitePath('post', post.locale, post.slug);
    return {
      id: post.id,
      locale: post.locale,
      slug: post.slug,
      title: post.title,
      status: post.status,
      state: this.entries.state(post),
      publishedAt: post.publishedAt,
      category: post.category,
      tags: textList(post.tags),
      featured: post.featured,
      cover: this.urls.refOrNull(post.cover),
      author: post.author,
      translationOfId: post.translationOfId,
      translatedTo: post.translations.map((t) => t.locale),
      path,
      url: this.entries.url(path),
      updatedBy: post.updatedBy,
      updatedAt: post.updatedAt,
    };
  }

  private async dto(post: PostRow): Promise<CmsPostDto> {
    const blocks = blocksOf(post.blocks);
    const [media, links] = await Promise.all([
      this.entries.mediaFor(blocks),
      this.entries.linksFor(blocks),
    ]);
    return {
      ...this.summary(post),
      summary: post.summary,
      blocks,
      media,
      links,
      seoTitle: post.seoTitle,
      seoDescription: post.seoDescription,
      noindex: post.noindex,
      readingMinutes: post.readingMinutes,
      translationOf: post.translationOf,
      translations: post.translations,
      version: post.version,
      createdAt: post.createdAt,
    };
  }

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
