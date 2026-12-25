import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type { PreviewLinkDto, PublishDto, RevisionDto } from '../../common/content.dto';
import type {
  CmsPageDto,
  CmsPageFilterDto,
  CmsEntryLookupDto,
  CmsEntryLookupQueryDto,
  CmsPageSummaryDto,
  CreateCmsPageDto,
  UpdateCmsPageDto,
} from '../dto/page.dto';

export const CMS_PAGES_SERVICE = Symbol('CMS_PAGES_SERVICE');

export interface ICmsPagesService {
  list(q: ListQuery<CmsPageFilterDto>): Promise<Paginated<CmsPageSummaryDto>>;
  lookup(q: ListQuery<CmsEntryLookupQueryDto>): Promise<Paginated<CmsEntryLookupDto>>;
  get(id: string): Promise<CmsPageDto>;
  create(dto: CreateCmsPageDto, userId: string): Promise<CmsPageDto>;
  update(id: string, dto: UpdateCmsPageDto, userId: string): Promise<CmsPageDto>;
  /** A copy of it, as a draft at an address of its own. */
  duplicate(id: string, userId: string): Promise<CmsPageDto>;
  /** Makes it the page the site's home shows. */
  makeHome(id: string): Promise<CmsPageDto>;
  publish(id: string, dto: PublishDto): Promise<CmsPageDto>;
  unpublish(id: string): Promise<CmsPageDto>;
  archive(id: string): Promise<CmsPageDto>;
  remove(id: string): Promise<void>;
  revisions(id: string, q: ListQuery<PaginationQueryDto>): Promise<Paginated<RevisionDto>>;
  restore(id: string, revisionId: string, version: number, userId: string): Promise<CmsPageDto>;
  preview(id: string): Promise<PreviewLinkDto>;
}
