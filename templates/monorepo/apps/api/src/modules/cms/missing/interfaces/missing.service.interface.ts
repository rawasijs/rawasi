import type { ListQuery, SearchPaginationQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type { CmsMissingPathDto, RecordMissingPathDto } from '../dto/missing.dto';

export const CMS_MISSING_SERVICE = Symbol('CMS_MISSING_SERVICE');

export interface ICmsMissingService {
  list(q: ListQuery<SearchPaginationQueryDto>): Promise<Paginated<CmsMissingPathDto>>;
  remove(id: string): Promise<void>;
  record(dto: RecordMissingPathDto): Promise<void>;
  /** Forgets those nobody asked for in a long time: how many went. */
  prune(): Promise<number>;
}
