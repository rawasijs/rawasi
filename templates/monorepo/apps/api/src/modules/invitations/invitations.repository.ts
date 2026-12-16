import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma';
import { PrismaService, type Db } from '../../database/prisma.service';
import type {
  IInvitationsRepository,
  InvitationRow,
  NewInvitation,
} from './interfaces/invitations.repository.interface';

const select = {
  id: true,
  email: true,
  locale: true,
  roleId: true,
  role: { select: { id: true, name: true } },
  invitedBy: { select: { id: true, name: true } },
  sentAt: true,
  expiresAt: true,
  createdAt: true,
} as const satisfies Prisma.InvitationSelect;

@Injectable()
export class InvitationsRepository implements IInvitationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: { search?: string; skip: number; take: number }) {
    const where: Prisma.InvitationWhereInput = q.search
      ? { email: { contains: q.search, mode: 'insensitive' } }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.invitation.findMany({
        where,
        select,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.invitation.count({ where }),
    ]);
    return { rows, total };
  }

  findById(id: string): Promise<InvitationRow | null> {
    return this.prisma.invitation.findUnique({ where: { id }, select });
  }

  findUsable(tokenHash: string, now: Date): Promise<InvitationRow | null> {
    return this.prisma.invitation.findFirst({
      where: { tokenHash, expiresAt: { gt: now } },
      select,
    });
  }

  upsert(data: NewInvitation): Promise<InvitationRow> {
    const fields = { ...data, sentAt: null };
    return this.prisma.invitation.upsert({
      where: { email: data.email },
      create: fields,
      update: fields,
      select,
    });
  }

  renew(id: string, data: Pick<NewInvitation, 'tokenHash' | 'invitedById' | 'expiresAt'>) {
    return this.prisma.invitation.update({
      where: { id },
      data: { ...data, sentAt: null },
      select,
    });
  }

  markSent(id: string, at: Date) {
    return this.prisma.invitation.update({ where: { id }, data: { sentAt: at }, select });
  }

  async delete(id: string) {
    return (await this.prisma.invitation.deleteMany({ where: { id } })).count === 1;
  }

  async consume(id: string, tokenHash: string, db: Db = this.prisma) {
    return (await db.invitation.deleteMany({ where: { id, tokenHash } })).count === 1;
  }
}
