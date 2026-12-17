import type { Db } from '../../../database/prisma.service';
import type { TeamMemberDto, TeamResponseDto } from '../dto/team.dto';

export const TEAMS_REPOSITORY = Symbol('TEAMS_REPOSITORY');

export type TeamView = TeamResponseDto;
export type TeamMemberView = TeamMemberDto;

export interface TeamData {
  name: string;
  description?: string | null;
}

/** Every query is inside one organization. */
export interface ITeamsRepository {
  findPage(
    organizationId: string,
    q: { search?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: TeamView[]; total: number }>;
  lookup(
    organizationId: string,
    q: { search?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: { id: string; name: string }[]; total: number }>;
  findById(organizationId: string, id: string, db?: Db): Promise<TeamView | null>;
  findByName(organizationId: string, name: string, db?: Db): Promise<{ id: string } | null>;
  create(organizationId: string, data: TeamData, db?: Db): Promise<{ id: string }>;
  update(organizationId: string, id: string, data: Partial<TeamData>, db?: Db): Promise<void>;
  delete(organizationId: string, id: string, db?: Db): Promise<void>;
  members(
    teamId: string,
    q: { search?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: TeamMemberView[]; total: number }>;
  /** The membership belongs to this organization. */
  isMember(organizationId: string, membershipId: string, db?: Db): Promise<boolean>;
  findMember(teamId: string, membershipId: string, db?: Db): Promise<TeamMemberView | null>;
  addMember(teamId: string, membershipId: string, isLead: boolean, db?: Db): Promise<void>;
  setLead(teamId: string, membershipId: string, isLead: boolean, db?: Db): Promise<void>;
  removeMember(teamId: string, membershipId: string, db?: Db): Promise<void>;
}
