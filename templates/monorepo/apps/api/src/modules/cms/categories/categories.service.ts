import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { isSlug, nextFreeSlug, slugify } from '@rawasi/cms';
import type { ListQuery } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { ENV, type Env } from '../../../config/env';
import { isUniqueViolation } from '../../../database/prisma-errors';
import { sitePath, slugTaken } from '../common/content';
import { TRASH, type ITrash } from '../../trash/interfaces/trash.interface';
import type {
  CmsCategoryDto,
  CmsCategoryFilterDto,
  CmsCategoryLookupQueryDto,
  CreateCmsCategoryDto,
  UpdateCmsCategoryDto,
} from './dto/category.dto';
import {
  CMS_CATEGORIES_REPOSITORY,
  type CategoryRow,
  type ICmsCategoriesRepository,
} from './interfaces/categories.repository.interface';
import type { ICmsCategoriesService } from './interfaces/categories.service.interface';

/** Groups of posts, one language each; a category that still holds posts is not deleted. */
@Injectable()
export class CmsCategoriesService implements ICmsCategoriesService {
  constructor(
    @Inject(CMS_CATEGORIES_REPOSITORY) private readonly categories: ICmsCategoriesRepository,
    @Inject(ENV) private readonly env: Env,
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}

  async list(q: ListQuery<CmsCategoryFilterDto>) {
    const { rows, total } = await this.categories.findPage({
      search: q.search,
      locale: q.locale,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<CmsCategoryDto>(
      rows.map((r) => this.dto(r)),
      total,
      q.page,
      q.limit,
    );
  }

  async lookup(q: ListQuery<CmsCategoryLookupQueryDto>) {
    const { rows, total } = await this.categories.lookup({
      search: q.search,
      locale: q.locale,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ids: q.includeIds ?? [],
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(id: string): Promise<CmsCategoryDto> {
    return this.dto(await this.row(id));
  }

  async create(dto: CreateCmsCategoryDto): Promise<CmsCategoryDto> {
    const locale = dto.locale ?? 'ar';
    const slug = await this.slug(locale, dto.slug, dto.name);
    const { id } = await this.write(() =>
      this.categories.create({
        locale,
        slug,
        name: dto.name,
        description: dto.description ?? null,
      }),
    );
    return this.get(id);
  }

  async update(id: string, dto: UpdateCmsCategoryDto): Promise<CmsCategoryDto> {
    const category = await this.row(id);
    const slug =
      dto.slug !== undefined && dto.slug !== category.slug
        ? await this.slug(category.locale, dto.slug, dto.name ?? category.name, id)
        : undefined;
    await this.write(() =>
      this.categories.update(id, {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(slug !== undefined ? { slug } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
      }),
    );
    return this.get(id);
  }

  async remove(id: string): Promise<void> {
    const category = await this.row(id);
    if (category.postsCount > 0)
      throw AppError.of(
        HttpStatus.CONFLICT,
        ERROR_CODES.CMS_CATEGORY_IN_USE,
        'Posts are filed under this category',
        { meta: { postsCount: category.postsCount } },
      );
    await this.trash.remove(
      { type: 'cms-categories', model: 'CmsCategory', id, title: category.name },
      (tx) => this.categories.delete(id, tx),
    );
  }

  /** The slug given (refused when taken), or the name's, numbered when taken. */
  private async slug(locale: string, given: string | undefined, name: string, exceptId?: string) {
    const base = given ?? slugify(name);
    if (!isSlug(base))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CMS_SLUG_INVALID,
        given ? 'Use lower-case letters, digits and hyphens' : 'Give it a slug',
        { field: 'slug', meta: { reason: given ? 'format' : 'empty' } },
      );
    const taken = await this.categories.takenSlugs(locale, base, exceptId);
    if (given === undefined) return nextFreeSlug(base, taken);
    if (taken.includes(base)) throw slugTaken();
    return base;
  }

  private async row(id: string): Promise<CategoryRow> {
    const category = await this.categories.findById(id);
    if (!category) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Category not found');
    return category;
  }

  private dto(c: CategoryRow): CmsCategoryDto {
    return {
      id: c.id,
      locale: c.locale,
      slug: c.slug,
      name: c.name,
      description: c.description,
      postsCount: c.postsCount,
      url: `${this.env.SITE_URL.replace(/\/+$/, '')}${sitePath('category', c.locale, c.slug)}`,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }

  private async write<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (isUniqueViolation(e)) throw slugTaken();
      throw e;
    }
  }
}
