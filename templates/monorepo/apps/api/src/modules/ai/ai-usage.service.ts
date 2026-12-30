import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Usage } from '@rawasi/ai';
import { addCivilDays, businessToday } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { PrismaService, type Db } from '../../database/prisma.service';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { AI_FEATURE_KEYS, AI_FEATURES, TOTAL, type AiFeature } from './ai-features';
import { costOf, halalasOf, type AiPricing } from './ai-price';
import type { AiUsageDto, UpdateAiLimitsDto } from './dto/ai-usage.dto';
import {
  AI_USAGE_REPOSITORY,
  type AiSpent,
  type IAiUsageRepository,
  type IAiUsageService,
} from './interfaces/ai-usage.interface';

const DAYS = 30;
/** Longer than any call: what a server that stopped in the middle kept aside is free after it. */
const HOLD_MS = 30 * 60_000;

interface Limits {
  total: number | null;
  features: Record<AiFeature, number | null>;
}
const microsOf = (r: AiSpent) => r.costMicros + r.estimatedMicros;

/** What the model costs the app: each feature's month against its own limit, and all of them together. */
@Injectable()
export class AiUsageService implements IAiUsageService {
  constructor(
    @Inject(AI_USAGE_REPOSITORY) private readonly repo: IAiUsageRepository,
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async against(feature: AiFeature) {
    const [limits, spent] = await Promise.all([this.limits(), this.month()]);
    return nearest(feature, limits, micros(spent));
  }

  async hold(feature: AiFeature, expect: Usage, { price }: AiPricing) {
    const written = await this.repo.limits();
    const { total, features } = limitsOf(written);
    if (total === null && features[feature] === null) return () => Promise.resolve();
    if (!written.has(TOTAL)) await this.repo.ready();
    const at = this.now();
    const id = await this.prisma.$transaction(async (tx) => {
      // One at a time from here: each sees what those before it keep aside.
      await this.repo.lock(tx);
      const limits = limitsOf(await this.repo.limits(tx));
      const spent = micros(await this.month(tx));
      for (const h of await this.repo.held(at, tx)) spent.push(h);
      const { used, limit } = nearest(feature, limits, spent);
      if (limit !== null && used >= limit)
        throw AppError.of(
          HttpStatus.TOO_MANY_REQUESTS,
          ERROR_CODES.AI_LIMIT_REACHED,
          'This month’s limit for the AI is spent',
          { meta: { limit } },
        );
      const until = new Date(at.getTime() + HOLD_MS);
      return this.repo.hold({ feature, micros: costOf(expect, price), until }, tx);
    });
    return () => this.repo.release(id, this.now());
  }

  async spend(feature: AiFeature, usage: Usage, { price, known }: AiPricing): Promise<void> {
    const cost = costOf(usage, price);
    await this.repo.spend(feature, businessToday(this.now()), {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      costMicros: known ? cost : 0,
      estimatedMicros: known ? 0 : cost,
    });
  }

  async get(): Promise<AiUsageDto> {
    const today = businessToday(this.now());
    const from = addCivilDays(today, 1 - DAYS);
    const [limits, spent, days] = await Promise.all([
      this.limits(),
      this.month(),
      this.repo.byDay(from, today),
    ]);
    const byDay = new Map(days.map((d) => [d.day, d.micros]));
    const sum = (rows: AiSpent[], of: (r: AiSpent) => number) =>
      rows.reduce((all, r) => all + of(r), 0);
    return {
      month: today.slice(0, 7),
      total: limits.total,
      cost: halalasOf(sum(spent, microsOf)),
      estimated: halalasOf(sum(spent, (r) => r.estimatedMicros)),
      features: AI_FEATURE_KEYS.map((feature) => {
        const own = spent.filter((r) => r.feature === feature);
        return {
          feature,
          limit: limits.features[feature],
          requests: sum(own, (r) => r.requests),
          tokens: sum(own, (r) => r.inputTokens + r.outputTokens),
          cost: halalasOf(sum(own, microsOf)),
          estimated: halalasOf(sum(own, (r) => r.estimatedMicros)),
        };
      }),
      days: Array.from({ length: DAYS }, (_, i) => {
        const day = addCivilDays(from, i);
        return { day, cost: halalasOf(byDay.get(day) ?? 0) };
      }),
    };
  }

  async setLimits(dto: UpdateAiLimitsDto): Promise<AiUsageDto> {
    const before = await this.limits();
    const after = {
      total: dto.total,
      features: {
        ...before.features,
        ...Object.fromEntries(dto.features.map((f) => [f.feature, f.limit])),
      },
    };
    await this.repo.saveLimits({ [TOTAL]: after.total, ...after.features });
    // rawasi:feature audit
    const flat = ({ total, features }: Limits) => ({ total, ...features });
    await this.audit.record({
      entityType: 'ai-usage',
      entityId: 'app',
      action: 'updated',
      before: flat(before),
      after: flat(after),
    });
    // rawasi:end audit
    return this.get();
  }

  private async limits(): Promise<Limits> {
    return limitsOf(await this.repo.limits());
  }

  /** The month so far, in Riyadh. */
  private month(tx?: Db) {
    const today = businessToday(this.now());
    return this.repo.byFeature(`${today.slice(0, 7)}-01`, today, tx);
  }
}

/** As written in the admin, else as each starts. */
function limitsOf(written: ReadonlyMap<string, number | null>): Limits {
  const features = Object.fromEntries(
    AI_FEATURE_KEYS.map((key) => [key, written.has(key) ? written.get(key)! : AI_FEATURES[key]]),
  ) as Record<AiFeature, number | null>;
  return { total: written.get(TOTAL) ?? null, features };
}

type Micros = { feature: string; micros: number }[];
const micros = (rows: ({ feature: string } & AiSpent)[]): Micros =>
  rows.map((r) => ({ feature: r.feature, micros: microsOf(r) }));

/** What this feature spent against its own limit, or all of them against the app's: the nearer. */
function nearest(feature: AiFeature, { total, features }: Limits, spent: Micros) {
  const cost = (rows: Micros) => halalasOf(rows.reduce((sum, r) => sum + r.micros, 0));
  const own = { used: cost(spent.filter((r) => r.feature === feature)), limit: features[feature] };
  const all = { used: cost(spent), limit: total };
  const left = ({ used, limit }: typeof own) => (limit === null ? Infinity : limit - used);
  return left(own) <= left(all) ? own : all;
}
