import { Injectable } from '@nestjs/common';
import { holding } from '../../common/authority';
import { PERMISSIONS } from '../../common/permissions';
import { upserting } from '../../database/engine';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import type { ProblemData, ProblemSource } from './common/problem-of';
import type { IProblemsRepository } from './interfaces/problems.interface';

const shown = {
  id: true,
  source: true,
  place: true,
  name: true,
  message: true,
  count: true,
  requestId: true,
  firstAt: true,
  lastAt: true,
  resolvedAt: true,
  resolvedBy: { select: { id: true, name: true } },
} satisfies Prisma.ProblemSelect;

@Injectable()
export class ProblemsRepository implements IProblemsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async record({ fingerprint, ...problem }: ProblemData, times: number, at: Date): Promise<void> {
    await upserting(() =>
      this.prisma.problem.upsert({
        where: { fingerprint },
        create: { fingerprint, ...problem, count: times, firstAt: at, lastAt: at },
        update: {
          count: { increment: times },
          lastAt: at,
          message: problem.message,
          stack: problem.stack,
          requestId: problem.requestId,
        },
      }),
    );
    await this.prisma.problem.updateMany({
      where: { fingerprint, resolvedAt: { not: null } },
      data: { resolvedAt: null, resolvedById: null, toldAt: null },
    });
  }

  async findPage(q: { open: boolean; source?: ProblemSource; skip: number; take: number }) {
    const where: Prisma.ProblemWhereInput = {
      resolvedAt: q.open ? null : { not: null },
      ...(q.source ? { source: q.source } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.problem.findMany({
        where,
        select: shown,
        orderBy: [{ lastAt: 'desc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.problem.count({ where }),
    ]);
    return { rows, total };
  }

  findById(id: string) {
    return this.prisma.problem.findUnique({ where: { id }, select: { ...shown, stack: true } });
  }

  async resolve(id: string, userId: string, at: Date): Promise<void> {
    await this.prisma.problem.updateMany({
      where: { id, resolvedAt: null },
      data: { resolvedAt: at, resolvedById: userId },
    });
  }

  async resolveSource(source: ProblemSource, except: string | null, at: Date): Promise<void> {
    await this.prisma.problem.updateMany({
      where: { source, resolvedAt: null, ...(except ? { name: { not: except } } : {}) },
      data: { resolvedAt: at },
    });
  }

  async takeUntold(at: Date) {
    const where = { toldAt: null, resolvedAt: null };
    const waiting = await this.prisma.problem.findMany({
      where,
      select: { id: true, source: true, place: true, name: true, message: true },
      orderBy: [{ lastAt: 'desc' }, { id: 'asc' }],
      take: 100,
    });
    const taken = await Promise.all(
      waiting.map(async (p) => {
        // Another instance may be telling of it at this moment: the one that marks it tells.
        const { count } = await this.prisma.problem.updateMany({
          where: { ...where, id: p.id },
          data: { toldAt: at },
        });
        return count > 0 ? p : null;
      }),
    );
    return taken.filter((p) => p !== null);
  }

  toldSince(since: Date) {
    return this.prisma.problem.count({ where: { toldAt: { gte: since } } });
  }

  async prune(before: Date) {
    return (await this.prisma.problem.deleteMany({ where: { lastAt: { lt: before } } })).count;
  }

  watchers() {
    return this.prisma.user.findMany({
      where: { isActive: true, ...holding([PERMISSIONS.problems.view]) },
      select: { id: true, email: true, locale: true },
    });
  }
}
