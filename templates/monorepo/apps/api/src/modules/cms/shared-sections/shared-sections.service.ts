import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { SectionBlock } from '@rawasi/cms';
import type { ListQuery } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import type { Prisma } from '../../../generated/prisma';
import { asJson, checkBlocks, derivedOf, editConflict, inUse, recordOf } from '../common/content';
import { CMS_CONTENT_REPOSITORY, type ICmsContentRepository } from '../common/content.repository';
import { CmsEntries } from '../common/entries';
import { SHARED_LIST, SHARED_SECTION } from '../common/shared-blocks';
import { TRASH, type ITrash } from '../../trash/interfaces/trash.interface';
import type {
  CmsSharedSectionDto,
  CmsSharedSectionFilterDto,
  CmsSharedSectionLookupQueryDto,
  CmsSharedSectionSummaryDto,
  CreateCmsSharedSectionDto,
  UpdateCmsSharedSectionDto,
} from './dto/shared-section.dto';
import {
  CMS_SHARED_SECTIONS_REPOSITORY,
  type ICmsSharedSectionsRepository,
  type SharedSectionRow,
} from './interfaces/shared-sections.repository.interface';
import type { ICmsSharedSectionsService } from './interfaces/shared-sections.service.interface';

/**
 * Sections kept once and shown on many pages (a call to action, the partners' logos): changed here,
 * changed everywhere at once. A page shows one through a section of type `shared` that names it.
 */
@Injectable()
export class CmsSharedSectionsService implements ICmsSharedSectionsService {
  constructor(
    @Inject(CMS_SHARED_SECTIONS_REPOSITORY)
    private readonly sections: ICmsSharedSectionsRepository,
    @Inject(CMS_CONTENT_REPOSITORY) private readonly content: ICmsContentRepository,
    private readonly entries: CmsEntries,
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}

  async list(q: ListQuery<CmsSharedSectionFilterDto>) {
    const { rows, total } = await this.sections.findPage({
      search: q.search,
      locale: q.locale,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows.map(summary), total, q.page, q.limit);
  }

  async lookup(q: ListQuery<CmsSharedSectionLookupQueryDto>) {
    const { rows, total } = await this.sections.lookup({
      search: q.search,
      locale: q.locale,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ids: q.includeIds ?? [],
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(id: string): Promise<CmsSharedSectionDto> {
    const row = await this.row(id);
    const block = blockOf(row.block);
    const [media, links, uses] = await Promise.all([
      this.entries.mediaFor([block]),
      this.entries.linksFor([block]),
      this.content.usedIn(SHARED_LIST, id),
    ]);
    return { ...summary(row), block, media, links, uses, version: row.version };
  }

  async create(dto: CreateCmsSharedSectionDto, userId: string): Promise<CmsSharedSectionDto> {
    const { id } = await this.sections.create({
      name: dto.name,
      locale: dto.locale ?? 'ar',
      ...(await this.checked(dto.block)),
      updatedById: userId,
    });
    return this.get(id);
  }

  async update(
    id: string,
    dto: UpdateCmsSharedSectionDto,
    userId: string,
  ): Promise<CmsSharedSectionDto> {
    const { version } = await this.row(id);
    if (dto.version !== version) throw editConflict(version);
    const saved = await this.sections.updateIfVersion(id, version, {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.block !== undefined ? await this.checked(dto.block) : {}),
      updatedById: userId,
    });
    if (!saved) throw editConflict(version + 1);
    return this.get(id);
  }

  async remove(id: string): Promise<void> {
    const { name } = await this.row(id);
    const uses = await this.content.usedIn(SHARED_LIST, id);
    if (uses.length > 0) throw inUse('Pages still show this section', uses);
    await this.trash.remove(
      { type: 'cms-shared-sections', model: 'CmsSharedSection', id, title: name },
      (tx) => this.sections.delete(id, tx),
    );
  }

  /** One section, checked as a page's are, with what is kept beside it. */
  private async checked(input: { type?: unknown; section?: unknown; style?: unknown }) {
    // One that only stands for another would show nothing, and could go round for ever.
    if (input.type !== 'section' || input.section === SHARED_SECTION)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.CMS_BLOCK_INVALID,
        'Give a section of any type but this one',
        { field: 'blocks.0.section', meta: { reason: 'BLOCK_TYPE_UNKNOWN' } },
      );
    // When and where it shows is each page's to say. One hidden may be unfinished: this is not.
    const style = {
      ...recordOf(input.style),
      ...{ hidden: false, from: null, to: null, screens: 'all', anchor: null },
    };
    const blocks = checkBlocks([{ ...input, style }]);
    await this.entries.checkRefs(blocks, null);
    const { links, uses } = derivedOf('', null, blocks);
    return {
      block: asJson(blocks[0]),
      mediaIds: this.entries.mediaIdsOf(blocks, null),
      links,
      uses,
    };
  }

  private async row(id: string): Promise<SharedSectionRow> {
    const row = await this.sections.findById(id);
    if (!row) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Section not found');
    return row;
  }
}

const blockOf = (value: Prisma.JsonValue) => value as unknown as SectionBlock;

const summary = (r: SharedSectionRow): CmsSharedSectionSummaryDto => ({
  id: r.id,
  name: r.name,
  locale: r.locale,
  section: blockOf(r.block).section,
  updatedBy: r.updatedBy,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});
