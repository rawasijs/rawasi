import { Injectable } from '@nestjs/common';
import type { ApprovalRequest, ApprovalStatus, ApprovalStep, Decision } from '@rawasi/approvals';
import { ignoringCase, upserting } from '../../database/engine';
import { nameSearch } from '../../database/name-search';
import { PrismaService, type Db } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import { keysOf, turnsOf, type Approver, type PathStep, type Person } from './common/path';
import type {
  DelegationRow,
  IApprovalsRepository,
  RequestFilter,
  RequestRow,
  TypeData,
  TypeRow,
} from './interfaces/approvals.repository.interface';

const json = (value: unknown) => value as Prisma.InputJsonValue;

const toType = ({ scopeId: _s, steps, ...t }: Prisma.ApprovalTypeGetPayload<object>): TypeRow => ({
  ...t,
  steps: steps as unknown as PathStep[],
});
const toRequest = (r: Prisma.ApprovalRequestGetPayload<object>): RequestRow => ({
  id: r.id,
  scopeId: r.scopeId,
  typeId: r.typeId,
  typeName: r.typeName,
  subjectType: r.subjectType ?? '',
  subjectId: r.subjectId ?? '',
  title: r.title,
  details: r.details,
  amount: r.amount === null ? null : Number(r.amount),
  // Whoever asked and whose account is gone since: nobody's id.
  requesterId: r.requesterId ?? '',
  steps: r.steps as unknown as ApprovalStep[],
  currentStep: r.currentStep,
  status: r.status as ApprovalStatus,
  decisions: (r.decisions as unknown as (Omit<Decision, 'at'> & { at: string })[]).map((d) => ({
    ...d,
    at: new Date(d.at),
  })),
  version: r.version,
  createdAt: r.createdAt,
  closedAt: r.closedAt,
});

// rawasi:feature organizations
const person = {
  roleId: true,
  user: { select: { id: true, name: true, email: true, locale: true } },
} satisfies Prisma.MembershipSelect;
// rawasi:end organizations

@Injectable()
export class ApprovalsRepository implements IApprovalsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async types(scopeId: string, q: Parameters<IApprovalsRepository['types']>[1]) {
    const where: Prisma.ApprovalTypeWhereInput = {
      scopeId,
      ...(q.activeOnly ? { isActive: true, kind: null } : {}),
      ...(q.search ? { name: ignoringCase({ contains: q.search }) } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.approvalType.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.approvalType.count({ where }),
    ]);
    return { rows: rows.map(toType), total };
  }

  async type(scopeId: string, id: string) {
    const row = await this.prisma.approvalType.findFirst({ where: { id, scopeId } });
    return row && toType(row);
  }

  typeByName(scopeId: string, name: string) {
    return this.prisma.approvalType.findFirst({
      where: { scopeId, name: ignoringCase({ equals: name }) },
      select: { id: true },
    });
  }

  async typeOfKind(scopeId: string, kind: string) {
    const row = await this.prisma.approvalType.findFirst({
      where: { scopeId, kind },
      orderBy: { createdAt: 'asc' },
    });
    return row && toType(row);
  }

  createType(scopeId: string, { steps, ...data }: TypeData) {
    return this.prisma.approvalType.create({
      data: { ...data, steps: json(steps), scopeId },
      select: { id: true },
    });
  }

  async updateType(scopeId: string, id: string, { steps, ...data }: Partial<TypeData>) {
    await this.prisma.approvalType.updateMany({
      where: { id, scopeId },
      data: { ...data, ...(steps ? { steps: json(steps) } : {}) },
    });
  }

  async deleteType(scopeId: string, id: string, db: Db = this.prisma) {
    await db.approvalType.deleteMany({ where: { id, scopeId } });
  }

  async requests(filter: RequestFilter, page: Parameters<IApprovalsRepository['requests']>[1]) {
    const where = this.where(filter);
    const order = page.oldestFirst ? 'asc' : 'desc';
    const [rows, total] = await Promise.all([
      this.prisma.approvalRequest.findMany({
        where,
        orderBy: [{ createdAt: order }, { id: order }],
        skip: page.skip,
        take: page.take,
      }),
      this.prisma.approvalRequest.count({ where }),
    ]);
    return { rows: rows.map(toRequest), total };
  }

  count(filter: RequestFilter) {
    return this.prisma.approvalRequest.count({ where: this.where(filter) });
  }

  async request(id: string, scopeId?: string) {
    const row = await this.prisma.approvalRequest.findFirst({
      where: { id, ...(scopeId === undefined ? {} : { scopeId }) },
    });
    return row && toRequest(row);
  }

  async latestOf(scopeId: string, subjectType: string, subjectId: string) {
    const row = await this.prisma.approvalRequest.findFirst({
      where: { scopeId, subjectType, subjectId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return row && toRequest(row);
  }

  async create({ steps, decisions, ...r }: Omit<RequestRow, 'version'>) {
    await this.prisma.approvalRequest.create({
      data: {
        ...r,
        subjectType: r.subjectType || null,
        subjectId: r.subjectId || null,
        steps: json(steps),
        decisions: json(decisions),
        turns: { create: turnsOf({ ...r, steps, decisions }).map((key) => ({ key })) },
      },
    });
  }

  save(id: string, version: number, next: ApprovalRequest) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.approvalRequest.updateMany({
        where: { id, version },
        data: {
          currentStep: next.currentStep,
          status: next.status,
          decisions: json(next.decisions),
          closedAt: next.closedAt ?? null,
          version: { increment: 1 },
        },
      });
      if (count === 0) return false;
      await tx.approvalTurn.deleteMany({ where: { requestId: id } });
      await tx.approvalTurn.createMany({
        data: turnsOf(next).map((key) => ({ requestId: id, key })),
      });
      return true;
    });
  }

  async scopesWaiting() {
    const rows = await this.prisma.approvalRequest.groupBy({
      by: ['scopeId'],
      where: { status: 'pending' },
      orderBy: { scopeId: 'asc' },
    });
    return rows.map((r) => r.scopeId);
  }

  async people(
    scopeId: string,
    among: { ids?: readonly string[]; approvers?: readonly Approver[] } = {},
  ): Promise<Person[]> {
    const named = (type: Approver['type']) =>
      (among.approvers ?? []).filter((a) => a.type === type).map((a) => a.id);
    // rawasi:feature organizations
    if (scopeId) {
      const rows = await this.prisma.membership.findMany({
        where: {
          organizationId: scopeId,
          user: { isActive: true },
          ...(among.ids ? { userId: { in: [...among.ids] } } : {}),
          ...(among.approvers
            ? { OR: [{ userId: { in: named('user') } }, { roleId: { in: named('role') } }] }
            : {}),
        },
        select: person,
        orderBy: { createdAt: 'asc' },
      });
      return rows.map((r) => ({ ...r.user, roleId: r.roleId }));
    }
    // rawasi:end organizations
    return this.prisma.user.findMany({
      where: {
        isActive: true,
        ...(among.ids ? { id: { in: [...among.ids] } } : {}),
        ...(among.approvers
          ? { OR: [{ id: { in: named('user') } }, { roleId: { in: named('role') } }] }
          : {}),
      },
      select: { id: true, name: true, email: true, locale: true, roleId: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  async names(ids: readonly string[]) {
    const wanted = [...new Set(ids)].filter(Boolean);
    if (wanted.length === 0) return new Map<string, string>();
    const rows = await this.prisma.user.findMany({
      where: { id: { in: wanted } },
      select: { id: true, name: true },
    });
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  async roleNames(scopeId: string, ids: readonly string[]) {
    const id = { in: [...new Set(ids)] };
    // rawasi:feature organizations
    if (scopeId) {
      const roles = await this.prisma.organizationRole.findMany({
        where: { organizationId: scopeId, id },
        select: { id: true, name: true },
      });
      return new Map(roles.map((r) => [r.id, r.name]));
    }
    // rawasi:end organizations
    const rows = await this.prisma.role.findMany({
      where: { id },
      select: { id: true, name: true },
    });
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  async approvers(scopeId: string, q: { search?: string; skip: number; take: number }) {
    const roles = await this.rolesFor(scopeId, q.search);
    const shown = roles.slice(q.skip, q.skip + q.take);
    const { rows, total } = await this.peopleFor(
      scopeId,
      q.search,
      Math.max(0, q.skip - roles.length),
      q.take - shown.length,
    );
    return {
      rows: [
        ...shown.map((r) => ({ type: 'role' as const, ...r, note: null })),
        ...rows.map((r) => ({ type: 'user' as const, ...r })),
      ],
      total: roles.length + total,
    };
  }

  async handedTo(scopeId: string, userId: string, today: Date) {
    const rows = await this.prisma.approvalDelegation.findMany({
      where: { scopeId, delegateId: userId, startsOn: { lte: today }, endsOn: { gte: today } },
      select: { userId: true },
    });
    return rows.map((r) => r.userId);
  }

  async delegates(scopeId: string, ids: readonly string[], today: Date) {
    const rows = await this.prisma.approvalDelegation.findMany({
      where: {
        scopeId,
        userId: { in: [...ids] },
        startsOn: { lte: today },
        endsOn: { gte: today },
      },
      select: { userId: true, delegateId: true },
    });
    return new Map(rows.map((r) => [r.userId, r.delegateId]));
  }

  delegation(scopeId: string, userId: string) {
    return this.prisma.approvalDelegation.findUnique({
      where: { scopeId_userId: { scopeId, userId } },
      select: { userId: true, delegateId: true, startsOn: true, endsOn: true },
    });
  }

  async setDelegation(
    scopeId: string,
    row: DelegationRow | { userId: string; delegateId: null },
  ): Promise<void> {
    const { userId } = row;
    if (row.delegateId === null) {
      await this.prisma.approvalDelegation.deleteMany({ where: { scopeId, userId } });
      return;
    }
    const { delegateId, startsOn, endsOn } = row;
    await upserting(() =>
      this.prisma.approvalDelegation.upsert({
        where: { scopeId_userId: { scopeId, userId } },
        create: { scopeId, userId, delegateId, startsOn, endsOn },
        update: { delegateId, startsOn, endsOn },
      }),
    );
  }

  private where(f: RequestFilter): Prisma.ApprovalRequestWhereInput {
    return {
      scopeId: f.scopeId,
      ...(f.status ? { status: f.status } : {}),
      ...(f.typeId ? { typeId: f.typeId } : {}),
      ...(f.requesterId ? { requesterId: f.requesterId } : {}),
      AND: [
        ...(f.search
          ? [
              {
                OR: [
                  { title: ignoringCase({ contains: f.search }) },
                  { requester: { OR: nameSearch(f.search) } },
                ],
              },
            ]
          : []),
        ...(f.waitingFor
          ? [
              {
                // The person themselves is the first: what they may not decide on, they may not in
                // another's place either.
                OR: f.waitingFor.map((p, _, [me]) => {
                  const { any, none } = keysOf(p);
                  return {
                    AND: [
                      { turns: { some: { key: { in: any } } } },
                      { turns: { none: { key: { in: [none, keysOf(me!).none] } } } },
                    ],
                  };
                }),
              },
            ]
          : []),
      ],
    };
  }

  /** Every role: an organization has a few. */
  private rolesFor(scopeId: string, search?: string) {
    const name = search ? { name: ignoringCase({ contains: search }) } : {};
    // rawasi:feature organizations
    if (scopeId)
      return this.prisma.organizationRole.findMany({
        where: { organizationId: scopeId, ...name },
        select: { id: true, name: true },
        orderBy: { createdAt: 'asc' },
      });
    // rawasi:end organizations
    return this.prisma.role.findMany({
      where: name,
      select: { id: true, name: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  private async peopleFor(
    scopeId: string,
    search: string | undefined,
    skip: number,
    take: number,
  ): Promise<{ rows: { id: string; name: string; note: string | null }[]; total: number }> {
    const user: Prisma.UserWhereInput = {
      isActive: true,
      ...(search ? { OR: nameSearch(search) } : {}),
    };
    // rawasi:feature organizations
    if (scopeId) {
      const where = { organizationId: scopeId, user };
      const [members, all] = await Promise.all([
        this.prisma.membership.findMany({
          where,
          select: { user: { select: { id: true, name: true } }, role: { select: { name: true } } },
          orderBy: [{ user: { name: 'asc' } }, { id: 'asc' }],
          skip,
          take,
        }),
        this.prisma.membership.count({ where }),
      ]);
      return { rows: members.map((m) => ({ ...m.user, note: m.role.name })), total: all };
    }
    // rawasi:end organizations
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where: user,
        select: { id: true, name: true, role: { select: { name: true } } },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip,
        take,
      }),
      this.prisma.user.count({ where: user }),
    ]);
    return {
      rows: rows.map((u) => ({ id: u.id, name: u.name, note: u.role?.name ?? null })),
      total,
    };
  }
}
