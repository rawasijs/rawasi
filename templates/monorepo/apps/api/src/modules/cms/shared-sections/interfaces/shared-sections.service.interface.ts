import type { ListQuery } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  CmsSharedSectionDto,
  CmsSharedSectionFilterDto,
  CmsSharedSectionLookupDto,
  CmsSharedSectionLookupQueryDto,
  CmsSharedSectionSummaryDto,
  CreateCmsSharedSectionDto,
  UpdateCmsSharedSectionDto,
} from '../dto/shared-section.dto';

export const CMS_SHARED_SECTIONS_SERVICE = Symbol('CMS_SHARED_SECTIONS_SERVICE');

export interface ICmsSharedSectionsService {
  list(q: ListQuery<CmsSharedSectionFilterDto>): Promise<Paginated<CmsSharedSectionSummaryDto>>;
  lookup(
    q: ListQuery<CmsSharedSectionLookupQueryDto>,
  ): Promise<Paginated<CmsSharedSectionLookupDto>>;
  get(id: string): Promise<CmsSharedSectionDto>;
  create(dto: CreateCmsSharedSectionDto, userId: string): Promise<CmsSharedSectionDto>;
  update(id: string, dto: UpdateCmsSharedSectionDto, userId: string): Promise<CmsSharedSectionDto>;
  remove(id: string): Promise<void>;
}
