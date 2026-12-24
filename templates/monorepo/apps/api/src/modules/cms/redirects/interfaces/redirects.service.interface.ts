import type { ListQuery, SearchPaginationQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  CmsRedirectDto,
  CreateCmsRedirectDto,
  UpdateCmsRedirectDto,
} from '../dto/redirect.dto';

export const CMS_REDIRECTS_SERVICE = Symbol('CMS_REDIRECTS_SERVICE');

export interface ICmsRedirectsService {
  list(q: ListQuery<SearchPaginationQueryDto>): Promise<Paginated<CmsRedirectDto>>;
  get(id: string): Promise<CmsRedirectDto>;
  create(dto: CreateCmsRedirectDto): Promise<CmsRedirectDto>;
  update(id: string, dto: UpdateCmsRedirectDto): Promise<CmsRedirectDto>;
  remove(id: string): Promise<void>;
  /** Where an old address leads, or null. */
  resolve(path: string): Promise<string | null>;
}
