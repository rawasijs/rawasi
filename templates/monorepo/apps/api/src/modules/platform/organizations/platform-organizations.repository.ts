import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma';
import { nameSearch } from '../../../database/name-search';
import { PrismaService } from '../../../database/prisma.service';
import type {
  IPlatformOrganizationsRepository,
  PlatformOrganizationView,
} from './interfaces/platform-organizations.repository.interface';

const include = {
  _count: { select: { members: true } },
  members: {
    where: { role: { isOwner: true } },
    select: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: 'asc' },
  },
} as const satisfies Prisma.OrganizationInclude;
type Row = Prisma.OrganizationGetPayload<{ include: typeof include }>;
const toView = ({
  _count,
  members,
  searchText: _searchText,
  soundText: _soundText,
  ...o
}: Row): PlatformOrganizationView => ({
  ...o,
  membersCount: _count.members,
  owners: members.map((m) => m.user),
});

@Injectable()
export class PlatformOrganizationsRepository implements IPlatformOrganizationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: { search?: string; isActive?: boolean; skip: number; take: number }) {
    const where: Prisma.OrganizationWhereInput = {
      ...(q.search
        ? {
            OR: [
              ...nameSearch(q.search),
              { crNumber: { contains: q.search } },
              { vatNumber: { contains: q.search } },
            ],
          }
        : {}),
      ...(q.isActive !== undefined ? { isActive: q.isActive } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        include,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.organization.count({ where }),
    ]);
    return { rows: rows.map(toView), total };
  }

  async findById(id: string) {
    const row = await this.prisma.organization.findUnique({ where: { id }, include });
    return row ? toView(row) : null;
  }

  async update(id: string, data: { name?: string; isActive?: boolean }) {
    await this.prisma.organization.update({ where: { id }, data });
  }

  findAccount(email: string) {
    return this.prisma.user.findUnique({ where: { email }, select: { id: true } });
  }
}
