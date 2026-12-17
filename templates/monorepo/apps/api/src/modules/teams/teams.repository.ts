import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma';
import { PrismaService, type Db } from '../../database/prisma.service';
import type {
  ITeamsRepository,
  TeamData,
  TeamMemberView,
  TeamView,
} from './interfaces/teams.repository.interface';

const include = {
  _count: { select: { members: true } },
  members: {
    where: { isLead: true },
    select: { membershipId: true, membership: { select: { user: { select: { name: true } } } } },
    orderBy: { createdAt: 'asc' },
  },
} as const satisfies Prisma.TeamInclude;
type TeamRow = Prisma.TeamGetPayload<{ include: typeof include }>;
const toView = (t: TeamRow): TeamView => ({
  id: t.id,
  name: t.name,
  description: t.description,
  membersCount: t._count.members,
  leads: t.members.map((m) => ({ membershipId: m.membershipId, name: m.membership.user.name })),
  createdAt: t.createdAt,
  updatedAt: t.updatedAt,
});

const memberInclude = {
  membership: { select: { userId: true, user: { select: { name: true, email: true } } } },
} as const;
type MemberRow = Prisma.TeamMemberGetPayload<{ include: typeof memberInclude }>;
const toMember = (m: MemberRow): TeamMemberView => ({
  membershipId: m.membershipId,
  userId: m.membership.userId,
  name: m.membership.user.name,
  email: m.membership.user.email,
  isLead: m.isLead,
  addedAt: m.createdAt,
});

const named = (organizationId: string, search?: string): Prisma.TeamWhereInput => ({
  organizationId,
  ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
});

@Injectable()
export class TeamsRepository implements ITeamsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(
    organizationId: string,
    q: { search?: string; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const where = named(organizationId, q.search);
    const [rows, total] = await Promise.all([
      db.team.findMany({
        where,
        include,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.team.count({ where }),
    ]);
    return { rows: rows.map(toView), total };
  }

  async lookup(
    organizationId: string,
    q: { search?: string; skip: number; take: number; ids: string[] },
    db: Db = this.prisma,
  ) {
    const select = { id: true, name: true } as const;
    const where = named(organizationId, q.search);
    const [rows, total, pinned] = await Promise.all([
      db.team.findMany({
        where,
        select,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.team.count({ where }),
      q.skip === 0 && q.ids.length > 0
        ? db.team.findMany({ where: { organizationId, id: { in: q.ids } }, select })
        : Promise.resolve([]),
    ]);
    const pinnedIds = new Set(pinned.map((r) => r.id));
    return { rows: [...pinned, ...rows.filter((r) => !pinnedIds.has(r.id))], total };
  }

  async findById(organizationId: string, id: string, db: Db = this.prisma) {
    const row = await db.team.findFirst({ where: { id, organizationId }, include });
    return row ? toView(row) : null;
  }

  findByName(organizationId: string, name: string, db: Db = this.prisma) {
    return db.team.findFirst({
      where: { organizationId, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
  }

  create(organizationId: string, data: TeamData, db: Db = this.prisma) {
    return db.team.create({ data: { ...data, organizationId }, select: { id: true } });
  }

  async update(organizationId: string, id: string, data: Partial<TeamData>, db: Db = this.prisma) {
    await db.team.updateMany({ where: { id, organizationId }, data });
  }

  async delete(organizationId: string, id: string, db: Db = this.prisma) {
    await db.team.deleteMany({ where: { id, organizationId } });
  }

  async members(
    teamId: string,
    q: { search?: string; skip: number; take: number },
    db: Db = this.prisma,
  ) {
    const where: Prisma.TeamMemberWhereInput = {
      teamId,
      ...(q.search
        ? {
            membership: {
              user: {
                OR: [
                  { name: { contains: q.search, mode: 'insensitive' } },
                  { email: { contains: q.search, mode: 'insensitive' } },
                ],
              },
            },
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      db.teamMember.findMany({
        where,
        include: memberInclude,
        orderBy: [
          { isLead: 'desc' },
          { membership: { user: { name: 'asc' } } },
          { membershipId: 'asc' },
        ],
        skip: q.skip,
        take: q.take,
      }),
      db.teamMember.count({ where }),
    ]);
    return { rows: rows.map(toMember), total };
  }

  async isMember(organizationId: string, membershipId: string, db: Db = this.prisma) {
    return (await db.membership.count({ where: { id: membershipId, organizationId } })) > 0;
  }

  async findMember(teamId: string, membershipId: string, db: Db = this.prisma) {
    const row = await db.teamMember.findUnique({
      where: { teamId_membershipId: { teamId, membershipId } },
      include: memberInclude,
    });
    return row ? toMember(row) : null;
  }

  async addMember(teamId: string, membershipId: string, isLead: boolean, db: Db = this.prisma) {
    await db.teamMember.create({ data: { teamId, membershipId, isLead } });
  }

  async setLead(teamId: string, membershipId: string, isLead: boolean, db: Db = this.prisma) {
    await db.teamMember.update({
      where: { teamId_membershipId: { teamId, membershipId } },
      data: { isLead },
    });
  }

  async removeMember(teamId: string, membershipId: string, db: Db = this.prisma) {
    await db.teamMember.delete({ where: { teamId_membershipId: { teamId, membershipId } } });
  }
}
