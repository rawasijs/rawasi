import type { ListQuery } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  CmsCategoryDto,
  CmsCategoryFilterDto,
  CmsCategoryLookupDto,
  CmsCategoryLookupQueryDto,
  CreateCmsCategoryDto,
  UpdateCmsCategoryDto,
} from '../dto/category.dto';

export const CMS_CATEGORIES_SERVICE = Symbol('CMS_CATEGORIES_SERVICE');

export interface ICmsCategoriesService {
  list(q: ListQuery<CmsCategoryFilterDto>): Promise<Paginated<CmsCategoryDto>>;
  lookup(q: ListQuery<CmsCategoryLookupQueryDto>): Promise<Paginated<CmsCategoryLookupDto>>;
  get(id: string): Promise<CmsCategoryDto>;
  create(dto: CreateCmsCategoryDto): Promise<CmsCategoryDto>;
  update(id: string, dto: UpdateCmsCategoryDto): Promise<CmsCategoryDto>;
  remove(id: string): Promise<void>;
}
