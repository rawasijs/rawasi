import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ListQuery, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { isUniqueViolation } from '../../database/prisma-errors';
import { TRASH, type ITrash } from '../trash/interfaces/trash.interface';
import type {
  AddTeamMemberDto,
  CreateTeamDto,
  TeamMemberDto,
  TeamResponseDto,
  UpdateTeamDto,
  UpdateTeamMemberDto,
} from './dto/team.dto';
import { TEAMS_REPOSITORY, type ITeamsRepository } from './interfaces/teams.repository.interface';
import type { ITeamsService } from './interfaces/teams.service.interface';

const notFound = () => AppError.notFound(ERROR_CODES.NOT_FOUND, 'Team not found');
const nameTaken = () =>
  AppError.conflict(ERROR_CODES.TEAM_NAME_TAKEN, 'A team with this name exists', 'name');

/** Teams: groups of an organization's members, one name each, its members from that organization only. */
@Injectable()
export class TeamsService implements ITeamsService {
  constructor(
    @Inject(TEAMS_REPOSITORY) private readonly teams: ITeamsRepository,
    @Inject(TRASH) private readonly trash: ITrash,
  ) {}

  async list(organizationId: string, q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.teams.findPage(organizationId, {
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async lookup(organizationId: string, q: ListQuery<LookupQueryDto>) {
    const { rows, total } = await this.teams.lookup(organizationId, {
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      ids: q.includeIds ?? [],
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async get(organizationId: string, id: string): Promise<TeamResponseDto> {
    const team = await this.teams.findById(organizationId, id);
    if (!team) throw notFound();
    return team;
  }

  async create(organizationId: string, dto: CreateTeamDto) {
    await this.assertNameFree(organizationId, dto.name, null);
    const team = await this.write(() =>
      this.teams.create(organizationId, { name: dto.name, description: dto.description ?? null }),
    );
    return this.get(organizationId, team.id);
  }

  async update(organizationId: string, id: string, dto: UpdateTeamDto) {
    await this.get(organizationId, id);
    if (dto.name !== undefined) await this.assertNameFree(organizationId, dto.name, id);
    await this.write(() =>
      this.teams.update(organizationId, id, {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
      }),
    );
    return this.get(organizationId, id);
  }

  async remove(organizationId: string, id: string) {
    const { name } = await this.get(organizationId, id);
    await this.trash.remove(
      { type: 'teams', model: 'Team', id, title: name, organizationId },
      (tx) => this.teams.delete(organizationId, id, tx),
    );
  }

  async members(organizationId: string, id: string, q: ListQuery<SearchPaginationQueryDto>) {
    await this.get(organizationId, id);
    const { rows, total } = await this.teams.members(id, {
      search: q.search,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated(rows, total, q.page, q.limit);
  }

  async addMember(organizationId: string, id: string, dto: AddTeamMemberDto) {
    await this.get(organizationId, id);
    if (!(await this.teams.isMember(organizationId, dto.membershipId)))
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, 'Member not found', {
        field: 'membershipId',
      });
    if (await this.teams.findMember(id, dto.membershipId))
      throw AppError.conflict(ERROR_CODES.ALREADY_EXISTS, 'Already in this team', 'membershipId');
    try {
      await this.teams.addMember(id, dto.membershipId, dto.isLead ?? false);
    } catch (e) {
      if (isUniqueViolation(e))
        throw AppError.conflict(ERROR_CODES.ALREADY_EXISTS, 'Already in this team', 'membershipId');
      throw e;
    }
    return (await this.teams.findMember(id, dto.membershipId))!;
  }

  async updateMember(
    organizationId: string,
    id: string,
    membershipId: string,
    dto: UpdateTeamMemberDto,
  ): Promise<TeamMemberDto> {
    await this.findMember(organizationId, id, membershipId);
    await this.teams.setLead(id, membershipId, dto.isLead);
    return (await this.teams.findMember(id, membershipId))!;
  }

  async removeMember(organizationId: string, id: string, membershipId: string) {
    await this.findMember(organizationId, id, membershipId);
    await this.teams.removeMember(id, membershipId);
  }

  private async findMember(organizationId: string, id: string, membershipId: string) {
    await this.get(organizationId, id);
    const member = await this.teams.findMember(id, membershipId);
    if (!member) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Not in this team');
    return member;
  }

  private async assertNameFree(organizationId: string, name: string, exceptId: string | null) {
    const other = await this.teams.findByName(organizationId, name);
    if (other && other.id !== exceptId) throw nameTaken();
  }

  private async write<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (isUniqueViolation(e)) throw nameTaken();
      throw e;
    }
  }
}
