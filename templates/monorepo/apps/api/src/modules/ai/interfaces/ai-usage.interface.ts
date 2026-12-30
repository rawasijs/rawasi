import type { Usage } from '@rawasi/ai';
import type { Db } from '../../../database/prisma.service';
import type { AiFeature } from '../ai-features';
import type { AiPricing } from '../ai-price';
import type { AiUsageDto, UpdateAiLimitsDto } from '../dto/ai-usage.dto';

export const AI_USAGE_REPOSITORY = Symbol('AI_USAGE_REPOSITORY');
export const AI_USAGE_SERVICE = Symbol('AI_USAGE_SERVICE');

export interface AiSpent {
  requests: number;
  inputTokens: number;
  outputTokens: number;
  /** Millionths of a dollar, at the model's own price: a question costs less than a halala. */
  costMicros: number;
  /** The same for the tokens of a model with no known price: a guess, at a dear model's. */
  estimatedMicros: number;
}

export interface IAiUsageRepository {
  /** Halalas by feature, and `total`: only what was written in the admin. */
  limits(tx?: Db): Promise<Map<string, number | null>>;
  /** Makes the whole app's limit's row, which `lock` takes, where it is not there yet. */
  ready(): Promise<void>;
  /** Makes whoever else would count against the limits wait until the transaction ends. */
  lock(tx: Db): Promise<void>;
  saveLimits(limits: Record<string, number | null>): Promise<void>;
  spend(feature: string, day: string, spent: Omit<AiSpent, 'requests'>): Promise<void>;
  byFeature(from: string, to: string, tx?: Db): Promise<({ feature: string } & AiSpent)[]>;
  byDay(from: string, to: string): Promise<{ day: string; micros: number }[]>;
  /** What the calls not answered yet keep aside, by feature. */
  held(at: Date, tx: Db): Promise<{ feature: string; micros: number }[]>;
  hold(hold: { feature: string; micros: number; until: Date }, tx: Db): Promise<string>;
  /** Lets one go, and with it those whose time has passed (a server stopped in the middle). */
  release(id: string, at: Date): Promise<void>;
}

export interface IAiUsageService {
  /** This month against the limit it reaches first (null: none), in halalas. */
  against(feature: AiFeature): Promise<{ used: number; limit: number | null }>;
  /**
   * Keeps what a call may cost aside before it is made, so many at once do not run far past a limit
   * together; AI_LIMIT_REACHED when it is spent. What comes back lets it go.
   */
  hold(feature: AiFeature, expect: Usage, pricing: AiPricing): Promise<() => Promise<void>>;
  spend(feature: AiFeature, usage: Usage, pricing: AiPricing): Promise<void>;
  get(): Promise<AiUsageDto>;
  setLimits(dto: UpdateAiLimitsDto): Promise<AiUsageDto>;
}
