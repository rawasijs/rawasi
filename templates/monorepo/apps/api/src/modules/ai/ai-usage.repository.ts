import { Injectable } from '@nestjs/common';
import { upserting } from '../../database/engine';
import { PrismaService, type Db } from '../../database/prisma.service';
import { TOTAL } from './ai-features';
import type { AiSpent, IAiUsageRepository } from './interfaces/ai-usage.interface';

const date = (day: string) => new Date(`${day}T00:00:00Z`);
const between = (from: string, to: string) => ({ day: { gte: date(from), lte: date(to) } });

@Injectable()
export class AiUsageRepository implements IAiUsageRepository {
  constructor(private readonly prisma: PrismaService) {}

  async limits(tx: Db = this.prisma) {
    const rows = await tx.aiLimit.findMany();
    return new Map(rows.map((r) => [r.feature, r.monthlyLimit]));
  }

  async ready() {
    await upserting(() =>
      this.prisma.aiLimit.upsert({
        where: { feature: TOTAL },
        create: { feature: TOTAL, monthlyLimit: null },
        update: {},
      }),
    );
  }

  async lock(tx: Db) {
    await tx.$queryRaw`SELECT feature FROM ai_limits WHERE feature = ${TOTAL} FOR UPDATE`;
  }

  async saveLimits(limits: Record<string, number | null>) {
    await upserting(() =>
      this.prisma.$transaction(
        Object.entries(limits).map(([feature, monthlyLimit]) =>
          this.prisma.aiLimit.upsert({
            where: { feature },
            create: { feature, monthlyLimit },
            update: { monthlyLimit },
          }),
        ),
      ),
    );
  }

  async spend(feature: string, day: string, spent: Omit<AiSpent, 'requests'>) {
    const key = { feature, day: date(day) };
    await upserting(() =>
      this.prisma.aiUsage.upsert({
        where: { feature_day: key },
        create: { ...key, requests: 1, ...spent },
        update: {
          requests: { increment: 1 },
          inputTokens: { increment: spent.inputTokens },
          outputTokens: { increment: spent.outputTokens },
          costMicros: { increment: spent.costMicros },
          estimatedMicros: { increment: spent.estimatedMicros },
        },
      }),
    );
  }

  async byFeature(from: string, to: string, tx: Db = this.prisma) {
    const rows = await tx.aiUsage.groupBy({
      by: ['feature'],
      where: between(from, to),
      _sum: {
        requests: true,
        inputTokens: true,
        outputTokens: true,
        costMicros: true,
        estimatedMicros: true,
      },
    });
    return rows.map(({ feature, _sum: s }) => ({
      feature,
      requests: s.requests ?? 0,
      inputTokens: Number(s.inputTokens ?? 0),
      outputTokens: Number(s.outputTokens ?? 0),
      costMicros: Number(s.costMicros ?? 0),
      estimatedMicros: Number(s.estimatedMicros ?? 0),
    }));
  }

  async byDay(from: string, to: string) {
    const rows = await this.prisma.aiUsage.groupBy({
      by: ['day'],
      where: between(from, to),
      _sum: { costMicros: true, estimatedMicros: true },
    });
    return rows.map((r) => ({
      day: r.day.toISOString().slice(0, 10),
      micros: Number(r._sum.costMicros ?? 0) + Number(r._sum.estimatedMicros ?? 0),
    }));
  }

  async held(at: Date, tx: Db) {
    const rows = await tx.aiHold.groupBy({
      by: ['feature'],
      where: { until: { gt: at } },
      _sum: { micros: true },
    });
    return rows.map((r) => ({ feature: r.feature, micros: Number(r._sum.micros ?? 0) }));
  }

  async hold(hold: { feature: string; micros: number; until: Date }, tx: Db) {
    return (await tx.aiHold.create({ data: hold, select: { id: true } })).id;
  }

  async release(id: string, at: Date) {
    await this.prisma.aiHold.deleteMany({ where: { OR: [{ id }, { until: { lte: at } }] } });
  }
}
