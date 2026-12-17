import type { ListQuery, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  AddTeamMemberDto,
  CreateTeamDto,
  TeamLookupDto,
  TeamMemberDto,
  TeamResponseDto,
  UpdateTeamDto,
  UpdateTeamMemberDto,
} from '../dto/team.dto';

export const TEAMS_SERVICE = Symbol('TEAMS_SERVICE');

/** The teams of the organization a request acts in, and who is in each. */
export interface ITeamsService {
  list(
    organizationId: string,
    q: ListQuery<SearchPaginationQueryDto>,
  ): Promise<Paginated<TeamResponseDto>>;
  lookup(organizationId: string, q: ListQuery<LookupQueryDto>): Promise<Paginated<TeamLookupDto>>;
  get(organizationId: string, id: string): Promise<TeamResponseDto>;
  create(organizationId: string, dto: CreateTeamDto): Promise<TeamResponseDto>;
  update(organizationId: string, id: string, dto: UpdateTeamDto): Promise<TeamResponseDto>;
  remove(organizationId: string, id: string): Promise<void>;
  members(
    organizationId: string,
    id: string,
    q: ListQuery<SearchPaginationQueryDto>,
  ): Promise<Paginated<TeamMemberDto>>;
  addMember(organizationId: string, id: string, dto: AddTeamMemberDto): Promise<TeamMemberDto>;
  updateMember(
    organizationId: string,
    id: string,
    membershipId: string,
    dto: UpdateTeamMemberDto,
  ): Promise<TeamMemberDto>;
  removeMember(organizationId: string, id: string, membershipId: string): Promise<void>;
}
