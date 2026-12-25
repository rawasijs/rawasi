import type { Principal } from '@rawasi/nest-auth';
import type { ListQuery, PaginationQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  FollowUpAssigneeOptionDto,
  FollowUpAssigneeQueryDto,
  FollowUpCountsDto,
  FollowUpDto,
  FollowUpEntryDto,
  FollowUpQueryDto,
  FollowUpScopeDto,
  UpdateFollowUpDto,
} from '../dto/follow-up.dto';

export const FOLLOW_UPS_SERVICE = Symbol('FOLLOW_UPS_SERVICE');

/** Which record: its resource and its id. */
export interface FollowedRecord {
  entityType: string;
  entityId: string;
}

/** What the team does about records: each answers only for the records the person may open. */
export interface IFollowUpsService {
  list(me: Principal, q: ListQuery<FollowUpQueryDto>): Promise<Paginated<FollowUpDto>>;
  counts(me: Principal, q: FollowUpScopeDto): Promise<FollowUpCountsDto>;
  assignees(q: ListQuery<FollowUpAssigneeQueryDto>): Promise<Paginated<FollowUpAssigneeOptionDto>>;
  get(me: Principal, record: FollowedRecord): Promise<FollowUpDto>;
  update(me: Principal, record: FollowedRecord, dto: UpdateFollowUpDto): Promise<FollowUpDto>;
  entries(
    me: Principal,
    record: FollowedRecord,
    q: ListQuery<PaginationQueryDto>,
  ): Promise<Paginated<FollowUpEntryDto>>;
  addNote(me: Principal, record: FollowedRecord, body: string): Promise<FollowUpEntryDto>;
  removeNote(me: Principal, record: FollowedRecord, noteId: string): Promise<void>;
}
