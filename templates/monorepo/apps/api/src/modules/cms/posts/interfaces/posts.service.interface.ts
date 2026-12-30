import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type { PreviewLinkDto, PublishDto, RevisionDto } from '../../common/content.dto';
import type { CmsEntryLookupDto, CmsEntryLookupQueryDto } from '../../pages/dto/page.dto';
import type {
  CmsPostDto,
  CmsPostFilterDto,
  CmsPostSummaryDto,
  CreateCmsPostDto,
  UpdateCmsPostDto,
} from '../dto/post.dto';

export const CMS_POSTS_SERVICE = Symbol('CMS_POSTS_SERVICE');

export interface ICmsPostsService {
  list(q: ListQuery<CmsPostFilterDto>): Promise<Paginated<CmsPostSummaryDto>>;
  lookup(q: ListQuery<CmsEntryLookupQueryDto>): Promise<Paginated<CmsEntryLookupDto>>;
  get(id: string): Promise<CmsPostDto>;
  /** `userId`: who wrote it, null for nobody; `id`: one its writer gives it, to find it by. */
  create(dto: CreateCmsPostDto, userId: string | null, id?: string): Promise<CmsPostDto>;
  update(id: string, dto: UpdateCmsPostDto, userId: string | null): Promise<CmsPostDto>;
  publish(id: string, dto: PublishDto): Promise<CmsPostDto>;
  unpublish(id: string): Promise<CmsPostDto>;
  archive(id: string): Promise<CmsPostDto>;
  remove(id: string): Promise<void>;
  revisions(id: string, q: ListQuery<PaginationQueryDto>): Promise<Paginated<RevisionDto>>;
  restore(id: string, revisionId: string, version: number, userId: string): Promise<CmsPostDto>;
  preview(id: string): Promise<PreviewLinkDto>;
}
