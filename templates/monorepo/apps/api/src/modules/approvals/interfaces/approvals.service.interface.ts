import type { ListQuery } from '@rawasi/nest-common';
import type { Locale, Paginated } from '@rawasi/shared';
import type {
  ApprovalCountsDto,
  ApprovalRequestDetailDto,
  ApprovalRequestDto,
  ApprovalRequestsQueryDto,
  CreateApprovalRequestDto,
  DecideApprovalDto,
  MyApprovalDelegationDto,
  SetApprovalDelegationDto,
} from '../dto/approval-request.dto';
import type {
  ApprovalKindDto,
  ApprovalTypeDto,
  ApprovalTypesQueryDto,
  ApproverOptionDto,
  CreateApprovalTypeDto,
  UpdateApprovalTypeDto,
} from '../dto/approval-type.dto';
import type { SearchPaginationQueryDto } from '@rawasi/nest-common';

/** Who asks, and where. */
export interface ApprovalCaller {
  scopeId: string;
  userId: string;
  /** Whether they may see everyone's (`approvals:view-all`). */
  seesAll: boolean;
}

export const APPROVAL_TYPES_SERVICE = Symbol('APPROVAL_TYPES_SERVICE');
/** The kinds of requests, and the path each goes through. */
export interface IApprovalTypesService {
  list(scopeId: string, q: ListQuery<ApprovalTypesQueryDto>): Promise<Paginated<ApprovalTypeDto>>;
  kinds(locale: Locale): ApprovalKindDto[];
  approvers(
    scopeId: string,
    q: ListQuery<SearchPaginationQueryDto>,
  ): Promise<Paginated<ApproverOptionDto>>;
  get(scopeId: string, id: string): Promise<ApprovalTypeDto>;
  create(scopeId: string, dto: CreateApprovalTypeDto): Promise<ApprovalTypeDto>;
  update(scopeId: string, id: string, dto: UpdateApprovalTypeDto): Promise<ApprovalTypeDto>;
  remove(scopeId: string, id: string): Promise<void>;
}

export const APPROVALS_SERVICE = Symbol('APPROVALS_SERVICE');
/** The requests themselves: asked for, decided, withdrawn; and who stands in for whom. */
export interface IApprovalsService {
  list(
    me: ApprovalCaller,
    q: ListQuery<ApprovalRequestsQueryDto>,
  ): Promise<Paginated<ApprovalRequestDto>>;
  counts(me: ApprovalCaller): Promise<ApprovalCountsDto>;
  get(me: ApprovalCaller, id: string): Promise<ApprovalRequestDetailDto>;
  create(me: ApprovalCaller, dto: CreateApprovalRequestDto): Promise<ApprovalRequestDetailDto>;
  decide(me: ApprovalCaller, id: string, dto: DecideApprovalDto): Promise<ApprovalRequestDetailDto>;
  cancel(me: ApprovalCaller, id: string): Promise<ApprovalRequestDetailDto>;
  delegation(me: ApprovalCaller): Promise<MyApprovalDelegationDto>;
  setDelegation(
    me: ApprovalCaller,
    dto: SetApprovalDelegationDto,
  ): Promise<MyApprovalDelegationDto>;
  endDelegation(me: ApprovalCaller): Promise<void>;
}
