import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma';
import { textList, upserting } from '../../database/engine';
import { PrismaService, type Db } from '../../database/prisma.service';
import type {
  IInvitationsRepository,
  InvitationRow,
  InvitedRole,
  NewAccount,
  NewInvitation,
} from './interfaces/invitations.repository.interface';

const select = {
  id: true,
  organizationId: true,
  organization: { select: { id: true, name: true } },
  email: true,
  locale: true,
  roleId: true,
  role: { select: { id: true, name: true } },
  invitedBy: { select: { id: true, name: true } },
  sentAt: true,
  expiresAt: true,
  createdAt: true,
} as const satisfies Prisma.InvitationSelect;

const roleSelect = { id: true, isOwner: true, permissions: true } as const;
type RoleRow = Prisma.OrganizationRoleGetPayload<{ select: typeof roleSelect }>;
const toRole = (r: RoleRow): InvitedRole => ({ ...r, permissions: textList(r.permissions) });

@Injectable()
export class InvitationsRepository implements IInvitationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(organizationId: string, q: { search?: string; skip: number; take: number }) {
    const where: Prisma.InvitationWhereInput = {
      organizationId,
      // Emails are stored lowercase.
      ...(q.search ? { email: { contains: q.search.trim().toLowerCase() } } : {}),
    };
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

  findById(organizationId: string, id: string): Promise<InvitationRow | null> {
    return this.prisma.invitation.findFirst({ where: { id, organizationId }, select });
  }

  findUsable(tokenHash: string, now: Date): Promise<InvitationRow | null> {
    return this.prisma.invitation.findFirst({
      where: { tokenHash, expiresAt: { gt: now } },
      select,
    });
  }

  upsert(data: NewInvitation): Promise<InvitationRow> {
    const fields = { ...data, sentAt: null };
    return upserting(() =>
      this.prisma.invitation.upsert({
        where: { organizationId_email: { organizationId: data.organizationId, email: data.email } },
        create: fields,
        update: fields,
        select,
      }),
    );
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

  async delete(organizationId: string, id: string) {
    return (await this.prisma.invitation.deleteMany({ where: { id, organizationId } })).count === 1;
  }

  async consume(id: string, tokenHash: string, db: Db = this.prisma) {
    return (await db.invitation.deleteMany({ where: { id, tokenHash } })).count === 1;
  }

  async seats(organizationId: string, now: Date, exceptEmail: string) {
    const [members, invitations] = await Promise.all([
      this.prisma.membership.count({ where: { organizationId } }),
      this.prisma.invitation.count({
        where: { organizationId, expiresAt: { gt: now }, email: { not: exceptEmail } },
      }),
    ]);
    return members + invitations;
  }

  async findRole(organizationId: string, roleId: string): Promise<InvitedRole | null> {
    const role = await this.prisma.organizationRole.findFirst({
      where: { id: roleId, organizationId },
      select: roleSelect,
    });
    return role && toRole(role);
  }

  async defaultRole(organizationId: string, db: Db = this.prisma): Promise<InvitedRole | null> {
    const role = await db.organizationRole.findFirst({
      where: { organizationId, isDefault: true },
      select: roleSelect,
    });
    return role && toRole(role);
  }

  findAccount(email: string, db: Db = this.prisma) {
    return db.user.findUnique({ where: { email }, select: { id: true } });
  }

  async isMember(organizationId: string, userId: string, db: Db = this.prisma) {
    return (await db.membership.count({ where: { organizationId, userId } })) > 0;
  }

  async mobileTaken(mobile: string) {
    return (await this.prisma.user.count({ where: { mobile } })) > 0;
  }

  createAccount(data: NewAccount, db: Db = this.prisma) {
    return db.user.create({ data, select: { id: true } });
  }

  async addMembership(
    organizationId: string,
    userId: string,
    roleId: string,
    db: Db = this.prisma,
  ) {
    await db.membership.create({ data: { organizationId, userId, roleId } });
  }
}
