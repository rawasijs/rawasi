import type { Prisma } from '@prisma/client';
import type { ApprovalRequest, ApprovalStatus, ApprovalStep, Decision } from '@rawasi/approvals';
import type { ApprovalStore } from '@rawasi/nest-approvals';
import type { Db } from './db';

type Row = Prisma.ApprovalRequestRowGetPayload<object>;

const toRequest = (r: Row): ApprovalRequest => ({
  id: r.id,
  subjectType: r.subjectType,
  subjectId: r.subjectId,
  requesterId: r.requesterId,
  steps: r.steps as unknown as ApprovalStep[],
  currentStep: r.currentStep,
  status: r.status as ApprovalStatus,
  decisions: (r.decisions as unknown as (Omit<Decision, 'at'> & { at: string })[]).map((d) => ({
    ...d,
    at: new Date(d.at),
  })),
  createdAt: r.createdAt,
  closedAt: r.closedAt,
});

/**
 * Implements the approvals module's store (`@rawasi/nest-approvals`). Saves carry a version, so
 * two people deciding at once cannot overwrite each other; the current approvers are stored as an
 * indexed array so the inbox is one query.
 */
export class PrismaApprovalRepository implements ApprovalStore {
  constructor(private readonly db: Db) {}

  async create(r: ApprovalRequest, approverKeys: string[] = []): Promise<void> {
    await this.db.approvalRequestRow.create({
      data: {
        ...r,
        steps: r.steps as unknown as Prisma.InputJsonValue,
        decisions: r.decisions as unknown as Prisma.InputJsonValue,
        currentApprovers: approverKeys,
      },
    });
  }

  async find(id: string): Promise<{ request: ApprovalRequest; version: number } | null> {
    const row = await this.db.approvalRequestRow.findUnique({ where: { id } });
    return row ? { request: toRequest(row), version: row.version } : null;
  }

  /** Saves the decided request only if nobody changed it since it was read; false means read again and retry. */
  async save(
    r: ApprovalRequest,
    expectedVersion: number,
    approverKeys: string[] = [],
  ): Promise<boolean> {
    const res = await this.db.approvalRequestRow.updateMany({
      where: { id: r.id, version: expectedVersion },
      data: {
        currentStep: r.currentStep,
        status: r.status,
        decisions: r.decisions as unknown as Prisma.InputJsonValue,
        closedAt: r.closedAt ?? null,
        currentApprovers: approverKeys,
        version: { increment: 1 },
      },
    });
    return res.count === 1;
  }

  /** Pending requests whose current step lists any of these keys, oldest first. */
  async inbox(
    keys: string[],
    q: { page: number; limit: number; subjectType?: string },
  ): Promise<{ data: ApprovalRequest[]; total: number }> {
    if (keys.length === 0) return { data: [], total: 0 };
    const where: Prisma.ApprovalRequestRowWhereInput = {
      status: 'pending',
      currentApprovers: { hasSome: keys },
      ...(q.subjectType ? { subjectType: q.subjectType } : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.approvalRequestRow.findMany({
        where,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.db.approvalRequestRow.count({ where }),
    ]);
    return { data: rows.map(toRequest), total };
  }

  /** Every request about a subject, newest first (to show its approval history on it). */
  async forSubject(subjectType: string, subjectId: string): Promise<ApprovalRequest[]> {
    const rows = await this.db.approvalRequestRow.findMany({
      where: { subjectType, subjectId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toRequest);
  }
}
