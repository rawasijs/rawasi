import type { Principal } from '@rawasi/nest-auth';
import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import type { OrganizationContext } from '@rawasi/nest-organizations';
import type { Paginated } from '@rawasi/shared';
import type {
  ChangeMemberRoleDto,
  FilterMemberDto,
  MemberAccessDto,
  MemberLookupDto,
  MemberResponseDto,
  SetMemberAccessDto,
} from '../dto/member.dto';

export const MEMBERS_SERVICE = Symbol('MEMBERS_SERVICE');

/** The people of the organization a request acts in. People join by invitation. */
export interface IMembersService {
  list(
    organizationId: string,
    q: ListQuery<FilterMemberDto>,
  ): Promise<Paginated<MemberResponseDto>>;
  lookup(organizationId: string, q: ListQuery<LookupQueryDto>): Promise<Paginated<MemberLookupDto>>;
  get(organizationId: string, id: string): Promise<MemberResponseDto>;
  changeRole(
    organization: OrganizationContext,
    me: Principal,
    id: string,
    dto: ChangeMemberRoleDto,
  ): Promise<MemberResponseDto>;
  /** What a member may do and why: their role, what was given to them and taken from them. */
  access(organization: OrganizationContext, me: Principal, id: string): Promise<MemberAccessDto>;
  setAccess(
    organization: OrganizationContext,
    me: Principal,
    id: string,
    dto: SetMemberAccessDto,
  ): Promise<MemberAccessDto>;
  remove(organization: OrganizationContext, me: Principal, id: string): Promise<void>;
}
